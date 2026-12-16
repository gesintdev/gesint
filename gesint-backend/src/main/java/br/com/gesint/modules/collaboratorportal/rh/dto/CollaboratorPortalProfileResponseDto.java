package br.com.gesint.modules.collaboratorportal.rh.dto;

import java.time.LocalDate;

import lombok.Builder;
import lombok.Getter;

/** Dados cadastrais e de trabalho do proprio colaborador (so leitura: quem altera e o RH). */
@Getter
@Builder
public class CollaboratorPortalProfileResponseDto {

    private final String name;
    private final String socialName;
    /** CPF com os digitos do meio visiveis, como na tela do portal. */
    private final String cpf;
    private final LocalDate birthDate;
    private final String email;
    private final String phone;
    private final String address;

    private final String companyName;
    private final String companyCode;
    private final String branchName;
    private final String jobTitle;
    private final String departmentName;
    private final LocalDate admissionDate;
    private final String workScheduleName;
    private final String collaboratorCode;

    /** Periodo de ferias que ja pode ser tirado; nulo enquanto nenhum periodo aquisitivo terminou. */
    private final Vacation vacation;

    @Getter
    @Builder
    public static class Vacation {
        private final int entitledDays;
        private final LocalDate acquisitionStart;
        private final LocalDate acquisitionEnd;
        /** Ultimo dia para a empresa conceder as ferias (fim do periodo concessivo). */
        private final LocalDate concessiveEnd;
        /** CONCESSIVE ou EXPIRED. */
        private final String status;
    }
}
