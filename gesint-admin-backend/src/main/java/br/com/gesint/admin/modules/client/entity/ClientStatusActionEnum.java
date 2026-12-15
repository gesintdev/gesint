package br.com.gesint.admin.modules.client.entity;

/**
 * Acao registrada no historico de status do cliente. BLOCK/UNBLOCK formam o eixo de acesso;
 * INACTIVATE/ACTIVATE formam o eixo de atividade. Em cada eixo vale o ultimo evento vigente no dia.
 */
public enum ClientStatusActionEnum {
    BLOCK,
    UNBLOCK,
    INACTIVATE,
    ACTIVATE;

    public boolean isAccessAxis() {
        return this == BLOCK || this == UNBLOCK;
    }
}
