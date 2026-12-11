package br.com.gesint.modules.collaboratorportal.auth;

import java.util.UUID;

/**
 * Principal do Portal do Colaborador. Nao e um {@link UUID} de proposito: os servicos do ERP so reconhecem
 * principal {@code UUID} como usuario ({@code app_user}), entao nunca confundem o colaborador
 * do portal com um usuario do sistema.
 */
public record CollaboratorPortalPrincipal(UUID accountId, UUID collaboratorId, UUID sessionId) {}
