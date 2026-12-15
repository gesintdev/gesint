export type ClientContactType = "EMAIL" | "PHONE";

export class ClientContactDto {
    type!: ClientContactType;
    value!: string;
}

export class Client {
    id!: string;
    code!: number;
    status!: string;
    name!: string;
    legalName?: string;
    slug!: string;
    companyCode?: string;
    document?: string;
    street?: string;
    number?: string;
    complement?: string;
    district?: string;
    city?: string;
    stateCode?: string;
    zipCode?: string;
    contacts?: ClientContactDto[];
    notes?: string;
    createdAt?: string;
    updatedAt?: string;
    /** Bloqueio vigente hoje (motivo e fim opcional). */
    blocked?: boolean;
    blockReason?: string;
    blockEndDate?: string;
    /** Inativacao vigente hoje (motivo e fim opcional). */
    inactive?: boolean;
    inactiveReason?: string;
    inactiveEndDate?: string;
}

export type ClientStatusAction = "BLOCK" | "UNBLOCK" | "INACTIVATE" | "ACTIVATE";

/** Bloquear, desbloquear, inativar ou ativar. Datas em yyyy-MM-dd; inicio vazio vale hoje. */
export class ClientStatusChangeDto {
    action!: ClientStatusAction;
    reason!: string;
    startDate?: string;
    endDate?: string;
}

export class ClientStatusEvent {
    id!: string;
    action!: ClientStatusAction;
    reason!: string;
    startDate!: string;
    endDate?: string;
    createdByName?: string;
    createdAt?: string;
}

/** Confirmacao da exclusao fisica: slug digitado e senha do operador. */
export class ClientPurgeDto {
    confirmationSlug!: string;
    password!: string;
}

/** Payload de create/update enviado à API. */
export class ClientCreateDto {
    name!: string;
    legalName?: string;
    slug!: string;
    document?: string;
    street?: string;
    number?: string;
    complement?: string;
    district?: string;
    city?: string;
    stateCode?: string;
    zipCode?: string;
    contacts?: ClientContactDto[];
    notes?: string;
}

/** Estado do formulário de Dados Básicos (email + telefones separados na UI). */
export class ClientFormDto {
    name!: string;
    legalName?: string;
    slug!: string;
    document?: string;
    street?: string;
    number?: string;
    complement?: string;
    district?: string;
    city?: string;
    stateCode?: string;
    zipCode?: string;
    contactEmail?: string;
    /** Telefones serializados com `; ` para o multi-valor. */
    phones?: string;
    notes?: string;
}
