import os
import pandas as pd
import requests
from io import StringIO
from datetime import datetime
from supabase import create_client, Client
from dotenv import load_dotenv

load_dotenv()

def sincronizar_supabase():
    url_supabase = os.environ.get("SUPABASE_URL")
    key_supabase = os.environ.get("SUPABASE_KEY")
    supabase: Client = create_client(url_supabase, key_supabase)

    # 1. Busca os dados na ANBIMA
    data_hoje_anbima = datetime.now().strftime("%y%m%d")
    url_anbima = f"https://www.anbima.com.br/informacoes/merc-sec/arqs/ms{data_hoje_anbima}.txt"
    headers = {'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)'}
    
    print("📥 Baixando arquivo do Mercado Secundário...")
    resposta = requests.get(url_anbima, headers=headers)
    
    if resposta.status_code != 200:
        print(f"❌ Erro ao baixar dados da ANBIMA. HTTP: {resposta.status_code}")
        return

    # 2. Processa o TXT com Pandas
    df = pd.read_csv(StringIO(resposta.text), sep='@', skiprows=2, encoding='latin1')
    df.columns = df.columns.str.strip()
    df = df.dropna(subset=['Codigo SELIC'])

    # 3. Limpeza e Tratamento de Dados
    print("🧹 Tratando os dados (datas e decimais)...")
    
    colunas_data = ['Data Referencia', 'Data Base/Emissao', 'Data Vencimento']
    for col in colunas_data:
        df[col] = df[col].fillna(0).astype(int).astype(str)
        df[col] = pd.to_datetime(df[col], format='%Y%m%d', errors='coerce').dt.strftime('%Y-%m-%d')

    colunas_numericas = ['Tx. Compra', 'Tx. Venda', 'Tx. Indicativas', 'PU']
    for col in colunas_numericas:
        df[col] = df[col].astype(str).str.replace(',', '.')
        df[col] = pd.to_numeric(df[col], errors='coerce')

    df_banco = df[['Codigo SELIC', 'Titulo', 'Data Referencia', 'Data Base/Emissao', 'Data Vencimento', 'Tx. Compra', 'Tx. Venda', 'Tx. Indicativas', 'PU']].copy()
    df_banco.columns = ['codigo_selic', 'titulo', 'data_referencia', 'data_base_emissao', 'data_vencimento', 'taxa_compra', 'taxa_venda', 'taxa_indicativa', 'pu']
    
    df_banco = df_banco.where(pd.notnull(df_banco), None)

    # O Filtro definitivo: remove apenas se o Título E a Data de Vencimento forem repetidos
    df_banco = df_banco.drop_duplicates(subset=['titulo', 'data_vencimento'], keep='first')

    registros = df_banco.to_dict(orient='records')

    # 4. Envia os dados para o Supabase
    print(f"🚀 Enviando {len(registros)} títulos únicos para o Supabase...")
    
    # O on_conflict usa a constraint UNIQUE que criamos no SQL
    resultado_upsert = supabase.table("titulos_mercado_secundario").upsert(
        registros, 
        on_conflict='titulo,data_vencimento'
    ).execute()
    
    print("✅ Carga finalizada com sucesso!")

    # 5. Rotina de Limpeza
    data_hoje_banco = datetime.now().strftime("%Y-%m-%d")
    print(f"🗑️ Verificando títulos vencidos na data de hoje ({data_hoje_banco})...")
    
    resultado_delete = supabase.table("titulos_mercado_secundario").delete().eq("data_vencimento", data_hoje_banco).execute()
    
    linhas_deletadas = len(resultado_delete.data)
    if linhas_deletadas > 0:
         print(f"✅ {linhas_deletadas} título(s) vencido(s) removido(s) da base.")
    else:
         print("✅ Nenhum título venceu hoje.")
         # 5. Vassoura: Deleta qualquer título que já passou da data de vencimento
    data_hoje_banco = datetime.now().strftime("%Y-%m-%d")
    print(f"🗑️ Limpando títulos vencidos (anteriores ou iguais a {data_hoje_banco})...")
    
    # O comando .lte significa "Less Than or Equal" (Menor ou Igual)
    resultado_delete = supabase.table("titulos_mercado_secundario").delete().lte("data_vencimento", data_hoje_banco).execute()
    
    linhas_deletadas = len(resultado_delete.data)
    if linhas_deletadas > 0:
         print(f"✅ {linhas_deletadas} título(s) vencido(s) removido(s). A tabela continua apenas com os ativos!")
    else:
         print("✅ Nenhum título precisou ser removido hoje.")

if __name__ == "__main__":
    sincronizar_supabase()