package br.com.gesint.modules.storage.config;

import java.net.URI;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import software.amazon.awssdk.auth.credentials.AwsBasicCredentials;
import software.amazon.awssdk.auth.credentials.StaticCredentialsProvider;
import software.amazon.awssdk.core.checksums.RequestChecksumCalculation;
import software.amazon.awssdk.core.checksums.ResponseChecksumValidation;
import software.amazon.awssdk.core.exception.SdkException;
import software.amazon.awssdk.regions.Region;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.S3Configuration;
import software.amazon.awssdk.services.s3.model.HeadBucketRequest;

/** Cliente S3 apontado para o Cloudflare R2. So existe com {@code gesint.storage.provider=r2}. */
@Configuration
@ConditionalOnProperty(prefix = "gesint.storage", name = "provider", havingValue = "r2")
public class R2StorageConfig {

    private static final Logger log = LoggerFactory.getLogger(R2StorageConfig.class);

    @Bean(destroyMethod = "close")
    public S3Client r2Client(StorageProperties properties) {
        StorageProperties.R2 r2 = properties.r2();
        return S3Client.builder()
                .endpointOverride(URI.create(r2.resolvedEndpoint()))
                // O R2 aceita "auto" como regiao.
                .region(Region.of("auto"))
                .credentialsProvider(StaticCredentialsProvider.create(
                        AwsBasicCredentials.create(r2.accessKeyId().trim(), r2.secretAccessKey().trim())))
                .serviceConfiguration(S3Configuration.builder().pathStyleAccessEnabled(true).build())
                // Checksums novos do SDK so quando a operacao exige: o R2 recomenda assim.
                .requestChecksumCalculation(RequestChecksumCalculation.WHEN_REQUIRED)
                .responseChecksumValidation(ResponseChecksumValidation.WHEN_REQUIRED)
                .build();
    }

    /** Confere na subida se o bucket existe e o token alcanca. Nao derruba o backend. */
    @Bean
    public ApplicationRunner r2StorageProbe(S3Client r2Client, StorageProperties properties) {
        return args -> {
            try {
                r2Client.headBucket(HeadBucketRequest.builder().bucket(properties.bucket()).build());
                log.info(
                        "Storage R2 pronto: bucket {}, prefixo {}/",
                        properties.bucket(),
                        properties.keyPrefix());
            } catch (SdkException e) {
                log.error(
                        "Storage R2 inacessivel (bucket {}): uploads retornarao STORAGE_UPLOAD_FAILED. "
                                + "Confira R2_ACCOUNT_ID, o token (R2_ACCESS_KEY_ID/R2_SECRET_ACCESS_KEY) e o nome do bucket. {}",
                        properties.bucket(),
                        e.getMessage());
            }
        };
    }
}
