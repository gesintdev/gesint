package br.com.gesint.core.report;

import java.time.OffsetDateTime;

/** Dados fixos do cabecalho e do rodape: empregador, quem gerou e quando. */
public record ReportHeader(
        String companyName, String companyCnpj, String generatedBy, OffsetDateTime generatedAt) {}
