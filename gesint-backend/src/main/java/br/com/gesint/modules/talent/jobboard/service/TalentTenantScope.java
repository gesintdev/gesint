package br.com.gesint.modules.talent.jobboard.service;

import java.util.Optional;
import java.util.function.Supplier;

import br.com.gesint.core.tenant.TenantContext;
import br.com.gesint.core.tenant.TenantContextHolder;

/**
 * Roda um trecho no contexto de uma empresa e devolve o contexto anterior. As rotas do Portal de
 * Vagas nao tem tenant; cada leitura ou candidatura numa empresa passa por aqui. Nao chamar dentro
 * de uma transacao ja aberta: a conexao precisa nascer com o schema da empresa.
 */
public final class TalentTenantScope {

    private TalentTenantScope() {}

    public static <T> T call(TenantContext tenant, Supplier<T> work) {
        Optional<TenantContext> previous = TenantContextHolder.getOptional();
        TenantContextHolder.set(tenant);
        try {
            return work.get();
        } finally {
            previous.ifPresentOrElse(TenantContextHolder::set, TenantContextHolder::clear);
        }
    }
}
