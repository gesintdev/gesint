-- Conta Gesint tambem por e-mail e senha. A conta so nasce depois que o candidato confirma o codigo enviado
-- ao e-mail: toda identidade tem e-mail verificado (pelo Google ou pelo codigo).

ALTER TABLE candidate_identity ALTER COLUMN google_sub DROP NOT NULL;
ALTER TABLE candidate_identity
    ADD COLUMN IF NOT EXISTS password_hash character varying(100),
    ADD COLUMN IF NOT EXISTS email_verified_at timestamp with time zone;

-- Contas que ja existem entraram pelo Google, que verificou o e-mail.
UPDATE candidate_identity SET email_verified_at = created_at WHERE email_verified_at IS NULL;
ALTER TABLE candidate_identity ALTER COLUMN email_verified_at SET NOT NULL;

-- Uma conta por e-mail: o login pelo Google com o mesmo e-mail entra na conta criada por senha, e vice-versa.
DROP INDEX IF EXISTS idx_candidate_identity_email;
CREATE UNIQUE INDEX IF NOT EXISTS uk_candidate_identity_email ON candidate_identity (lower(email));

-- Codigo de confirmacao por e-mail (criar conta ou trocar a senha). Vale 10 minutos e poucas tentativas.
-- So o hash do codigo fica gravado. No cadastro, nome e hash da senha esperam aqui ate a confirmacao.
CREATE TABLE IF NOT EXISTS candidate_email_code (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    purpose character varying(20) NOT NULL,
    email character varying(200) NOT NULL,
    full_name character varying(200),
    password_hash character varying(100),
    code_hash character varying(100) NOT NULL,
    attempts integer NOT NULL DEFAULT 0,
    send_count integer NOT NULL DEFAULT 1,
    last_sent_at timestamp with time zone NOT NULL DEFAULT now(),
    created_at timestamp with time zone NOT NULL DEFAULT now(),
    expires_at timestamp with time zone NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS uk_candidate_email_code ON candidate_email_code (purpose, lower(email));
CREATE INDEX IF NOT EXISTS idx_candidate_email_code_expires ON candidate_email_code (expires_at);
