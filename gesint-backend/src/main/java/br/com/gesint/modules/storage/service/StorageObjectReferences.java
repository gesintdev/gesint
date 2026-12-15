package br.com.gesint.modules.storage.service;

import java.util.UUID;

/**
 * Campo de outro modulo que aponta direto para um objeto do storage, sem vinculo (ex.: {@code photo_object_id}).
 * Antes de mandar um arquivo trocado para a lixeira, o storage pergunta a cada implementacao se ainda ha
 * registro usando o objeto. A consulta deve ver todas as filiais e tambem registros excluidos (consulta nativa),
 * para nao apagar arquivo que outro registro ainda mostra ou que volta numa restauracao.
 */
public interface StorageObjectReferences {

    boolean isReferenced(UUID objectId);
}
