export type User = {
  username: string;
  nome: string;
  role: "admin" | "motorista" | "ajudante";
};

export type Registro = {
  id: number;
  user_id: number;
  motorista_nome: string;
  data: string;
  hora: string;
  placa_veiculo: string;
  numero_nfe: string | null;
  foto_obs_key: string | null;
  foto_canhoto_key: string | null;
  tem_ocorrencia: number;
  ocorrencia: string | null;
  enviado_whatsapp: number;
  created_at: string;
};

export type OcrFields = {
  placa: string | null;
  numero_nfe: string | null;
  ocorrencia: string | null;
};

export type Usuario = {
  id: number;
  username: string;
  nome: string;
  cpf: string | null;
  role: string;
  created_at: string;
};

export type RelatorioLinha = {
  id: number;
  motorista_nome: string;
  data: string;
  hora: string;
  placa_veiculo: string;
  numero_nfe: string | null;
  foto_canhoto_key: string | null;
  tem_ocorrencia: number;
  ocorrencia: string | null;
  enviado_whatsapp: number;
};

export type Relatorio = {
  resumo: {
    mes: string;
    total: number;
    comOcorrencia: number;
    comCanhoto: number;
    enviadosWhatsapp: number;
    motoristas: number;
  };
  registros: RelatorioLinha[];
};