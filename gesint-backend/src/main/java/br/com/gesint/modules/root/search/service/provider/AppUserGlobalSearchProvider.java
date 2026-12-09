package br.com.gesint.modules.root.search.service.provider;

import java.util.List;

import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Component;

import br.com.gesint.core.entity.StatusEnum;
import br.com.gesint.core.util.TextSearchUtils;
import br.com.gesint.modules.root.entity.AppUser;
import br.com.gesint.modules.root.repository.AppUserRepository;
import br.com.gesint.modules.root.search.document.SearchDocumentType;
import br.com.gesint.modules.root.search.dto.GlobalSearchItemDto;
import br.com.gesint.modules.root.search.service.GlobalSearchProvider;

@Component
public class AppUserGlobalSearchProvider implements GlobalSearchProvider {

    public static final String HREF = "/settings/users";

    private final AppUserRepository appUserRepository;

    public AppUserGlobalSearchProvider(AppUserRepository appUserRepository) {
        this.appUserRepository = appUserRepository;
    }

    @Override
    public SearchDocumentType getType() {
        return SearchDocumentType.APP_USER;
    }

    @Override
    public String getLabel() {
        return "Usuários";
    }

    @Override
    public String requiredAuthority() {
        return "user:read";
    }

    @Override
    public List<GlobalSearchItemDto> search(String query, int limit) {
        String pattern = TextSearchUtils.toLikePattern(query);
        if (pattern == null) {
            return List.of();
        }
        return appUserRepository
                .searchForGlobal(StatusEnum.DELETED, pattern, PageRequest.of(0, limit))
                .stream()
                .map(this::toItem)
                .toList();
    }

    private GlobalSearchItemDto toItem(AppUser user) {
        String title = user.getName() == null || user.getName().isBlank() ? user.getUsername() : user.getName();
        return GlobalSearchItemDto.builder()
                .id(user.getId())
                .title(title)
                .subtitle(user.getUsername())
                .href(HREF)
                .build();
    }
}
