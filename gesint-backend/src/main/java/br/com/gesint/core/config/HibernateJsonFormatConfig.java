package br.com.gesint.core.config;

import java.util.Map;

import org.hibernate.cfg.MappingSettings;
import org.hibernate.type.format.jackson.JacksonJsonFormatMapper;
import org.springframework.boot.hibernate.autoconfigure.HibernatePropertiesCustomizer;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.SerializationFeature;
import com.fasterxml.jackson.datatype.jsr310.JavaTimeModule;

/**
 * O Jackson do HTTP e o Jackson 3 do Spring. O jsonb do Hibernate usa Jackson 2,
 * criado sem o modulo de {@code java.time}. Sem isso, um dependente com data de
 * nascimento nao serializa e o cadastro da admissao falha.
 */
@Configuration
public class HibernateJsonFormatConfig {

    @Bean
    HibernatePropertiesCustomizer hibernateJsonFormatMapperCustomizer() {
        JacksonJsonFormatMapper formatMapper = jsonFormatMapper();
        return (Map<String, Object> properties) ->
                properties.put(MappingSettings.JSON_FORMAT_MAPPER, formatMapper);
    }

    static JacksonJsonFormatMapper jsonFormatMapper() {
        ObjectMapper objectMapper = new ObjectMapper()
                .registerModule(new JavaTimeModule())
                .disable(SerializationFeature.WRITE_DATES_AS_TIMESTAMPS);
        return new JacksonJsonFormatMapper(objectMapper);
    }
}
