package br.com.gesint.admin.modules.client.storage;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import br.com.gesint.admin.modules.client.service.TenantFileStoragePurger;
import software.amazon.awssdk.core.exception.SdkException;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.model.Delete;
import software.amazon.awssdk.services.s3.model.DeleteObjectsRequest;
import software.amazon.awssdk.services.s3.model.DeleteObjectsResponse;
import software.amazon.awssdk.services.s3.model.ListObjectsV2Request;
import software.amazon.awssdk.services.s3.model.ObjectIdentifier;
import software.amazon.awssdk.services.s3.model.S3Object;

/**
 * Apaga no Cloudflare R2 os arquivos do cliente excluido.
 *
 * <p>Durante a transacao, enquanto o schema existe, le as chaves em {@code "<schema>".storage_object}. A
 * remocao no bucket acontece depois do commit: se a exclusao dos dados voltar atras, nenhum arquivo e
 * apagado. Alem das chaves listadas, varre os prefixos {@code <keyPrefix>/<schema>/} e
 * {@code trash/<keyPrefix>/<schema>/} (lixeira), para levar orfaos e arquivos ja excluidos.
 *
 * <p>Falha no R2 depois do commit nao desfaz a exclusao: fica registrada no log com o prefixo, para limpeza manual.
 */
@Component
@ConditionalOnProperty(prefix = "gesint-admin.storage", name = "provider", havingValue = "r2")
public class R2TenantFileStoragePurger implements TenantFileStoragePurger {

    private static final Logger log = LoggerFactory.getLogger(R2TenantFileStoragePurger.class);
    private static final int DELETE_BATCH = 1000;
    /** Lixeira do gesint-backend: arquivo excluido fica em {@code trash/<chave original>}. */
    private static final String TRASH_PREFIX = "trash/";

    private final S3Client r2Client;
    private final TenantStorageProperties properties;
    private final JdbcTemplate jdbcTemplate;

    public R2TenantFileStoragePurger(
            S3Client r2Client, TenantStorageProperties properties, JdbcTemplate jdbcTemplate) {
        this.r2Client = r2Client;
        this.properties = properties;
        this.jdbcTemplate = jdbcTemplate;
    }

    @Override
    public void purgeTenantFiles(UUID clientId, String schema) {
        Map<String, Set<String>> keysByBucket = listTenantObjectKeys(schema);
        String prefix = properties.keyPrefix() + "/" + schema + "/";
        Runnable removal = () -> removeFromBucket(clientId, keysByBucket, prefix, TRASH_PREFIX + prefix);
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    removal.run();
                }
            });
        } else {
            removal.run();
        }
    }

    /** Chaves dos objetos que estao no R2 (sem {@code local_file_path}), incluindo os de exclusao logica. */
    private Map<String, Set<String>> listTenantObjectKeys(String schema) {
        Map<String, Set<String>> keysByBucket = new LinkedHashMap<>();
        String table = "\"" + schema + "\".storage_object";
        Boolean exists = jdbcTemplate.queryForObject("SELECT to_regclass(?) IS NOT NULL", Boolean.class, table);
        if (!Boolean.TRUE.equals(exists)) {
            return keysByBucket;
        }
        jdbcTemplate.query(
                "SELECT bucket, object_key FROM " + table + " WHERE local_file_path IS NULL",
                rs -> {
                    keysByBucket
                            .computeIfAbsent(rs.getString("bucket"), bucket -> new LinkedHashSet<>())
                            .add(rs.getString("object_key"));
                });
        return keysByBucket;
    }

    private void removeFromBucket(
            UUID clientId, Map<String, Set<String>> keysByBucket, String prefix, String trashPrefix) {
        try {
            Map<String, Set<String>> all = new LinkedHashMap<>(keysByBucket);
            all.computeIfAbsent(properties.bucket(), bucket -> new LinkedHashSet<>())
                    .addAll(listPrefix(properties.bucket(), prefix));
            all.get(properties.bucket()).addAll(listPrefix(properties.bucket(), trashPrefix));
            int removed = 0;
            for (Map.Entry<String, Set<String>> entry : all.entrySet()) {
                removed += deleteKeys(entry.getKey(), new ArrayList<>(entry.getValue()));
            }
            log.warn("Exclusao do cliente {}: {} arquivo(s) apagado(s) no R2 (prefixo {}).", clientId, removed, prefix);
        } catch (SdkException e) {
            log.error(
                    "Exclusao do cliente {}: falha ao apagar arquivos no R2. Apague manualmente o prefixo {} do bucket {}.",
                    clientId,
                    prefix,
                    properties.bucket(),
                    e);
        }
    }

    private List<String> listPrefix(String bucket, String prefix) {
        List<String> keys = new ArrayList<>();
        r2Client.listObjectsV2Paginator(ListObjectsV2Request.builder().bucket(bucket).prefix(prefix).build())
                .contents()
                .stream()
                .map(S3Object::key)
                .forEach(keys::add);
        return keys;
    }

    private int deleteKeys(String bucket, List<String> keys) {
        int removed = 0;
        for (int start = 0; start < keys.size(); start += DELETE_BATCH) {
            List<ObjectIdentifier> batch = keys.subList(start, Math.min(start + DELETE_BATCH, keys.size())).stream()
                    .map(key -> ObjectIdentifier.builder().key(key).build())
                    .toList();
            DeleteObjectsResponse response = r2Client.deleteObjects(DeleteObjectsRequest.builder()
                    .bucket(bucket)
                    .delete(Delete.builder().objects(batch).quiet(true).build())
                    .build());
            if (response.hasErrors() && !response.errors().isEmpty()) {
                log.error("R2: {} objeto(s) nao apagado(s) no bucket {}: {}", response.errors().size(), bucket,
                        response.errors().getFirst());
            }
            removed += batch.size() - response.errors().size();
        }
        return removed;
    }
}
