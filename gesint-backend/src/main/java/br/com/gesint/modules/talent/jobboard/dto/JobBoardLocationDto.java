package br.com.gesint.modules.talent.jobboard.dto;

/** Cidade com vaga aberta, para o autocompletar do filtro de local. */
public record JobBoardLocationDto(String cityName, String stateCode, long jobs) {}
