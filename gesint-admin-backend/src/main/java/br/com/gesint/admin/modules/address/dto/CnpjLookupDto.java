package br.com.gesint.admin.modules.address.dto;

import lombok.Builder;
import lombok.Getter;

import java.util.List;

/** Dados publicos do CNPJ (BrasilAPI), normalizados para o cadastro de cliente e filial. */
@Getter
@Builder
public class CnpjLookupDto {
    private final String document;
    private final String name;
    private final String legalName;
    private final String street;
    private final String number;
    private final String complement;
    private final String district;
    private final String city;
    private final String stateCode;
    private final String zipCode;
    private final String contactEmail;
    /** Telefones so com digitos (DDD + numero); a mascara e do frontend. */
    private final List<String> phones;
}
