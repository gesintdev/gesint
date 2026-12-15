package br.com.gesint.admin.modules.address.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withServerError;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withStatus;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;

import br.com.gesint.admin.core.exception.BusinessException;
import br.com.gesint.admin.modules.address.dto.CnpjLookupDto;
import br.com.gesint.admin.modules.address.exception.AddressExceptions;

/** Consulta de CNPJ pelo servidor do admin: normaliza a resposta da BrasilAPI. */
class CnpjLookupServiceTest {

    private static final String URL = "https://brasilapi.com.br/api/cnpj/v1/";

    private MockRestServiceServer server;
    private CnpjLookupService service;

    @BeforeEach
    void setUp() {
        RestClient.Builder builder = RestClient.builder();
        server = MockRestServiceServer.bindTo(builder).build();
        service = new CnpjLookupService(builder);
    }

    @Test
    void normalizaOsDadosDoCnpj() {
        server.expect(requestTo(URL + "00000000000191"))
                .andRespond(withSuccess(
                        """
                        {"cnpj":"00000000000191","razao_social":"BANCO DO BRASIL SA","nome_fantasia":"",
                         "email":"Contato@BB.com.br","ddd_telefone_1":"6134939002","ddd_telefone_2":"",
                         "descricao_tipo_de_logradouro":"QUADRA","logradouro":"SAUN QUADRA 5 BLOCO B",
                         "numero":"SN","complemento":"ANDAR T I","bairro":"ASA NORTE","municipio":"BRASILIA",
                         "uf":"df","cep":"70040-912"}
                        """,
                        MediaType.APPLICATION_JSON));

        CnpjLookupDto result = service.findByCnpj("00.000.000/0001-91");

        assertThat(result.getDocument()).isEqualTo("00000000000191");
        assertThat(result.getName()).isEqualTo("BANCO DO BRASIL SA");
        assertThat(result.getStreet()).isEqualTo("QUADRA SAUN QUADRA 5 BLOCO B");
        assertThat(result.getCity()).isEqualTo("BRASILIA");
        assertThat(result.getStateCode()).isEqualTo("DF");
        assertThat(result.getZipCode()).isEqualTo("70040912");
        assertThat(result.getContactEmail()).isEqualTo("contato@bb.com.br");
        assertThat(result.getPhones()).containsExactly("6134939002");
        server.verify();
    }

    @Test
    void cnpjForaDaBasePublicaViraNaoEncontrado() {
        server.expect(requestTo(URL + "83635820000187")).andRespond(withStatus(HttpStatus.NOT_FOUND));

        assertThatThrownBy(() -> service.findByCnpj("83635820000187"))
                .isInstanceOfSatisfying(BusinessException.class, ex -> {
                    assertThat(ex.getCode()).isEqualTo(AddressExceptions.CNPJ_NOT_FOUND_CODE);
                    assertThat(ex.getStatus()).isEqualTo(HttpStatus.NOT_FOUND);
                });
    }

    @Test
    void falhaDaBrasilApiViraProvedorIndisponivel() {
        server.expect(requestTo(URL + "00000000000191")).andRespond(withServerError());

        assertThatThrownBy(() -> service.findByCnpj("00000000000191"))
                .isInstanceOfSatisfying(BusinessException.class, ex ->
                        assertThat(ex.getCode()).isEqualTo(AddressExceptions.CNPJ_PROVIDER_UNAVAILABLE_CODE));
    }

    @Test
    void cnpjIncompletoNemConsultaABrasilApi() {
        assertThatThrownBy(() -> service.findByCnpj("123"))
                .isInstanceOfSatisfying(BusinessException.class, ex ->
                        assertThat(ex.getCode()).isEqualTo(AddressExceptions.INVALID_CNPJ_CODE));
        server.verify();
    }
}
