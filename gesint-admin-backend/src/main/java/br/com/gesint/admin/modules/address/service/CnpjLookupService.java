package br.com.gesint.admin.modules.address.service;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpHeaders;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

import br.com.gesint.admin.modules.address.dto.BrasilApiCnpjResponseDto;
import br.com.gesint.admin.modules.address.dto.CnpjLookupDto;
import br.com.gesint.admin.modules.address.exception.AddressException;

/**
 * Consulta dados publicos do CNPJ na BrasilAPI pelo servidor. Chamada direta do
 * navegador falha de forma intermitente (a BrasilAPI recusa o endpoint de CNPJ
 * sem cabecalho CORS), por isso passa pelo backend como a consulta de CEP.
 */
@Service
public class CnpjLookupService {

    private final RestClient brasilApiClient;

    /** Como o {@link AddressLookupService}: o admin nao expoe {@code RestClient.Builder} como bean. */
    @Autowired
    public CnpjLookupService() {
        this(RestClient.builder());
    }

    /** Para teste: permite ligar o {@code MockRestServiceServer} no builder. */
    CnpjLookupService(RestClient.Builder restClientBuilder) {
        this.brasilApiClient = restClientBuilder
                .baseUrl("https://brasilapi.com.br/api/cnpj/v1")
                .defaultHeader(HttpHeaders.USER_AGENT, "Gesint")
                .build();
    }

    @PreAuthorize("hasAuthority('platform:admin')")
    public CnpjLookupDto findByCnpj(String cnpj) {
        String normalized = digits(cnpj);
        if (normalized.length() != 14) {
            throw AddressException.invalidCnpj();
        }

        BrasilApiCnpjResponseDto response;
        try {
            response = brasilApiClient
                    .get()
                    .uri("/{cnpj}", normalized)
                    .retrieve()
                    .body(BrasilApiCnpjResponseDto.class);
        } catch (HttpClientErrorException.NotFound ex) {
            throw AddressException.cnpjNotFound();
        } catch (RestClientException ex) {
            throw AddressException.cnpjProviderUnavailable();
        }
        if (response == null) {
            throw AddressException.cnpjNotFound();
        }

        String legalName = trim(response.getRazaoSocial());
        String tradeName = trim(response.getNomeFantasia());
        return CnpjLookupDto.builder()
                .document(normalized)
                .name(tradeName.isEmpty() ? legalName : tradeName)
                .legalName(legalName)
                .street(joinStreet(response.getDescricaoTipoDeLogradouro(), response.getLogradouro()))
                .number(trim(response.getNumero()))
                .complement(trim(response.getComplemento()))
                .district(trim(response.getBairro()))
                .city(trim(response.getMunicipio()))
                .stateCode(trim(response.getUf()).toUpperCase(Locale.ROOT))
                .zipCode(digits(response.getCep()))
                .contactEmail(trim(response.getEmail()).toLowerCase(Locale.ROOT))
                .phones(phones(response.getDddTelefone1(), response.getDddTelefone2()))
                .build();
    }

    /** A BrasilAPI ja devolve o tipo dentro do logradouro em alguns CNPJs; nao repete. */
    private String joinStreet(String type, String name) {
        String streetType = trim(type);
        String streetName = trim(name);
        if (streetType.isEmpty()) return streetName;
        if (streetName.toUpperCase(Locale.ROOT).startsWith(streetType.toUpperCase(Locale.ROOT))) return streetName;
        return (streetType + " " + streetName).trim();
    }

    private List<String> phones(String... raw) {
        List<String> result = new ArrayList<>();
        for (String value : raw) {
            String phone = digits(value);
            if (phone.length() >= 10) result.add(phone);
        }
        return result;
    }

    private String digits(String value) {
        return value == null ? "" : value.replaceAll("\\D", "");
    }

    private String trim(String value) {
        return value == null ? "" : value.trim();
    }
}
