package br.com.gesint.modules.rh.person.collaborators.address.dto;

import lombok.Builder;
import lombok.Getter;

import java.util.List;
import java.util.UUID;

/**
 * Dados publicos do CNPJ, normalizados para os formularios. UF e cidade vem do
 * catalogo pelo codigo IBGE do municipio; ficam nulos quando nao ha correspondencia.
 */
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
    private final String zipCode;
    private final String contactEmail;
    /** Telefones so com digitos (DDD + numero); a mascara e do frontend. */
    private final List<String> phones;
    private final UUID cityId;
    private final String cityName;
    private final UUID stateId;
    private final String stateCode;
}
