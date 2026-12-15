package br.com.gesint.modules.careers.site.service;

import java.util.List;
import java.util.UUID;

import br.com.gesint.modules.careers.integration.CareersVacancy;

/**
 * O que a empresa publica para o Portal de Vagas: nome de exibicao, logo, se mostra salario e as
 * vagas publicadas marcadas para a vitrine geral. Lido dentro do contexto da empresa.
 */
public record CareersBoardSnapshot(
        String companyName, UUID logoObjectId, boolean showSalary, List<CareersVacancy> vacancies) {}
