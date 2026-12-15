package br.com.gesint.modules.rh.person.jobvacancy.service;

/**
 * Uma vaga da empresa atual foi criada, alterada, ativada, inativada ou excluida. Quem ouve (o
 * indice do Portal de Vagas) le a vaga de novo depois do commit; o evento nao carrega dado.
 */
public record JobVacancyChangedEvent() {}
