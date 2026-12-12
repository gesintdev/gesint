package br.com.gesint.admin.modules.client.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

import org.junit.jupiter.api.Test;

import br.com.gesint.admin.core.exception.BusinessException;

class ClientSlugTest {

    @Test
    void keepsTheTypedSlugInLowerCase() {
        assertEquals("testeprod", ClientSlug.require(" TesteProd "));
    }

    @Test
    void rejectsSlugDerivedFromADisplayName() {
        assertThrows(BusinessException.class, () -> ClientSlug.require("Teste em Produção"));
    }

    @Test
    void adoptsConfiguredSubdomainWhenTheFormEchoesTheStoredSlug() {
        assertEquals(
                "testeprod",
                ClientSlug.definedOnClientSave("teste-em-producao", "testeprod", "teste-em-producao"));
    }

    @Test
    void typedSlugReplacesThePreviousAddress() {
        assertEquals("outro", ClientSlug.definedOnClientSave("teste-em-producao", "testeprod", "outro"));
    }
}
