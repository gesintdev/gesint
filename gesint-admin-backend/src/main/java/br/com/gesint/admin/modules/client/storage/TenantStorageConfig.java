package br.com.gesint.admin.modules.client.storage;

import java.net.URI;

import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import software.amazon.awssdk.auth.credentials.AwsBasicCredentials;
import software.amazon.awssdk.auth.credentials.StaticCredentialsProvider;
import software.amazon.awssdk.core.checksums.RequestChecksumCalculation;
import software.amazon.awssdk.core.checksums.ResponseChecksumValidation;
import software.amazon.awssdk.regions.Region;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.S3Configuration;

@Configuration
@EnableConfigurationProperties(TenantStorageProperties.class)
public class TenantStorageConfig {

    /** Cliente S3 apontado para o Cloudflare R2. So existe com {@code gesint-admin.storage.provider=r2}. */
    @Bean(destroyMethod = "close")
    @ConditionalOnProperty(prefix = "gesint-admin.storage", name = "provider", havingValue = "r2")
    public S3Client tenantStorageR2Client(TenantStorageProperties properties) {
        TenantStorageProperties.R2 r2 = properties.r2();
        return S3Client.builder()
                .endpointOverride(URI.create(r2.resolvedEndpoint()))
                .region(Region.of("auto"))
                .credentialsProvider(StaticCredentialsProvider.create(
                        AwsBasicCredentials.create(r2.accessKeyId().trim(), r2.secretAccessKey().trim())))
                .serviceConfiguration(S3Configuration.builder().pathStyleAccessEnabled(true).build())
                .requestChecksumCalculation(RequestChecksumCalculation.WHEN_REQUIRED)
                .responseChecksumValidation(ResponseChecksumValidation.WHEN_REQUIRED)
                .build();
    }
}
