/** Tracos do perfil comportamental: cada um e uma posicao de 0 a 100 entre dois polos. */
export class JobPositionBehavioralTraits {
    decisionMaking!: number;
    workPace!: number;
    workStyle!: number;
    autonomy!: number;
    riskManagement!: number;
    socialInteraction!: number;
    communication!: number;
    relationship!: number;
    motivation!: number;
}

export type JobPositionBehavioralTraitKey = keyof JobPositionBehavioralTraits;

export class JobPositionBehavioralProfile extends JobPositionBehavioralTraits {
    id!: string;
    code!: number;
    status!: "ACTIVE" | "INACTIVE" | "DELETED";
    jobPositionId!: string;
    companyId?: string | null;
    createdAt?: string;
    updatedAt?: string;
}

export class JobPositionBehavioralProfileCreateDto extends JobPositionBehavioralTraits {
    jobPositionId!: string;
}
