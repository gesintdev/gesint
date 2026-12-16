package br.com.gesint.modules.rh.person.collaborators.address.dto;

import lombok.Getter;
import lombok.NoArgsConstructor;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.annotation.JsonProperty;

/** Resposta da BrasilAPI para /api/cnpj/v1/{cnpj}; so os campos usados no cadastro. */
@Getter
@NoArgsConstructor
@JsonIgnoreProperties(ignoreUnknown = true)
public class BrasilApiCnpjResponseDto {
    private String cnpj;

    @JsonProperty("razao_social")
    private String razaoSocial;

    @JsonProperty("nome_fantasia")
    private String nomeFantasia;

    private String email;

    @JsonProperty("ddd_telefone_1")
    private String dddTelefone1;

    @JsonProperty("ddd_telefone_2")
    private String dddTelefone2;

    @JsonProperty("descricao_tipo_de_logradouro")
    private String descricaoTipoDeLogradouro;

    private String logradouro;
    private String numero;
    private String complemento;
    private String bairro;
    private String municipio;
    private String uf;
    private String cep;

    @JsonProperty("codigo_municipio_ibge")
    private Integer codigoMunicipioIbge;
}
