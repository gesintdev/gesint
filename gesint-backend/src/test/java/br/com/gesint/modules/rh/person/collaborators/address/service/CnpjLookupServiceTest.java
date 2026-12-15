package br.com.gesint.modules.rh.person.collaborators.address.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withServerError;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withStatus;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

import java.util.Optional;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;

import br.com.gesint.core.exception.BusinessException;
import br.com.gesint.modules.rh.person.collaborators.address.dto.CnpjLookupDto;
import br.com.gesint.modules.rh.person.collaborators.address.entity.City;
import br.com.gesint.modules.rh.person.collaborators.address.entity.State;
import br.com.gesint.modules.rh.person.collaborators.address.exception.AddressExceptions;
import br.com.gesint.modules.rh.person.collaborators.address.repository.CityRepository;

/** Consulta de CNPJ pelo servidor: normaliza a BrasilAPI e resolve UF/cidade pelo IBGE. */
class CnpjLookupServiceTest {

    private static final String URL = "https://brasilapi.com.br/api/cnpj/v1/";

    private CityRepository cityRepository;
    private MockRestServiceServer server;
    private CnpjLookupService service;

    @BeforeEach
    void setUp() {
        cityRepository = mock(CityRepository.class);
        RestClient.Builder builder = RestClient.builder();
        server = MockRestServiceServer.bindTo(builder).build();
        service = new CnpjLookupService(cityRepository, builder);
    }

    @Test
    void preencheDadosEResolveCidadePeloIbge() {
        UUID stateId = UUID.randomUUID();
        UUID cityId = UUID.randomUUID();
        State state = State.builder().abbreviation("DF").build();
        state.setId(stateId);
        City city = City.builder().ibgeCode(5300108).name("Brasília").state(state).build();
        city.setId(cityId);
        when(cityRepository.findByIbgeCode(5300108)).thenReturn(Optional.of(city));
        server.expect(requestTo(URL + "00000000000191"))
                .andRespond(withSuccess(
                        """
                        {"cnpj":"00000000000191","razao_social":"BANCO DO BRASIL SA","nome_fantasia":"DIRECAO GERAL",
                         "email":"Contato@BB.com.br","ddd_telefone_1":"6134939002","ddd_telefone_2":"",
                         "descricao_tipo_de_logradouro":"QUADRA","logradouro":"SAUN QUADRA 5 BLOCO B",
                         "numero":"SN","complemento":"ANDAR T I","bairro":"ASA NORTE","municipio":"BRASILIA",
                         "uf":"DF","cep":"70040912","codigo_municipio_ibge":5300108}
                        """,
                        MediaType.APPLICATION_JSON));

        CnpjLookupDto result = service.findByCnpj("00.000.000/0001-91");

        assertThat(result.getDocument()).isEqualTo("00000000000191");
        assertThat(result.getLegalName()).isEqualTo("BANCO DO BRASIL SA");
        assertThat(result.getName()).isEqualTo("DIRECAO GERAL");
        assertThat(result.getStreet()).isEqualTo("QUADRA SAUN QUADRA 5 BLOCO B");
        assertThat(result.getZipCode()).isEqualTo("70040912");
        assertThat(result.getContactEmail()).isEqualTo("contato@bb.com.br");
        assertThat(result.getPhones()).containsExactly("6134939002");
        assertThat(result.getCityId()).isEqualTo(cityId);
        assertThat(result.getStateId()).isEqualTo(stateId);
        assertThat(result.getStateCode()).isEqualTo("DF");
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
