-- Telefones da filial seguem o cadastro da matriz: vários números no mesmo campo.
ALTER TABLE admin.client_branch
    ALTER COLUMN phone TYPE character varying(200);
