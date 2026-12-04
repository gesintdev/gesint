package br.com.gesint.modules.root.assistant.knowledge;

import java.util.ArrayList;
import java.util.List;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class AssistantCatalogItem {

    private String id;
    private String system;
    private String menu;
    private String topic;
    private String action;
    private String href;
    private String routeId;
    private String permission;
    private AssistantCatalogComplexity complexity;

    /**
     * Vale para qualquer cliente, sem o produto do {@code system}.
     * Registrar o próprio ponto é assim: o gerenciamento fica no Gestão de Ponto.
     */
    private boolean availableWithoutContract;

    @Builder.Default
    private List<String> keywords = new ArrayList<>();

    @Builder.Default
    private List<String> steps = new ArrayList<>();

    /** Explicacoes em linguagem de negocio (por que a tela e assim, lista vazia, etc.). */
    @Builder.Default
    private List<String> guidance = new ArrayList<>();
}
