package br.com.gesint.core.config;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.LocalDate;
import java.util.List;

import org.junit.jupiter.api.Test;

import com.fasterxml.jackson.databind.type.TypeFactory;

import br.com.gesint.modules.rh.person.collaborators.admission.dto.AdmissionDependentDto;

class HibernateJsonFormatConfigTest {

    @Test
    void serializesDependentBirthDateAsIsoDate() {
        List<AdmissionDependentDto> dependents = List.of(AdmissionDependentDto.builder()
                .fullName("Ana")
                .birthDate(LocalDate.of(2018, 3, 4))
                .relationship("Filha")
                .build());

        var mapper = HibernateJsonFormatConfig.jsonFormatMapper();
        var listType = TypeFactory.defaultInstance()
                .constructCollectionType(List.class, AdmissionDependentDto.class);
        String json = mapper.toString(dependents, listType);

        assertThat(json).contains("\"birthDate\":\"2018-03-04\"");

        List<AdmissionDependentDto> read = mapper.fromString(json, listType);
        assertThat(read).hasSize(1);
        assertThat(read.getFirst().getBirthDate()).isEqualTo(LocalDate.of(2018, 3, 4));
        assertThat(read.getFirst().getFullName()).isEqualTo("Ana");
    }
}
