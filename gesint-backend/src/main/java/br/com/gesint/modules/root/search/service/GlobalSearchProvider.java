package br.com.gesint.modules.root.search.service;

import java.util.List;

import br.com.gesint.modules.cfg.access.entity.SystemScopeEnum;
import br.com.gesint.modules.root.search.document.SearchDocumentType;
import br.com.gesint.modules.root.search.dto.GlobalSearchItemDto;

public interface GlobalSearchProvider {

    SearchDocumentType getType();

    String getLabel();

    String requiredAuthority();

    /**
     * Produto que precisa estar contratado para este grupo aparecer.
     * Nulo quando o cadastro é compartilhado ou faz parte da configuração, que não se vende.
     */
    default SystemScopeEnum requiredSystem() {
        return null;
    }

    List<GlobalSearchItemDto> search(String query, int limit);
}
