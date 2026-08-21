import numpy as np
import holidays
from datetime import date

def calcular_ltn(data_liquidacao, data_vencimento, taxa_usuario_aa, taxa_anbima_aa):
    # 1. Configura os feriados nacionais brasileiros
    feriados_br = holidays.Brazil(years=range(data_liquidacao.year, data_vencimento.year + 1))
    lista_feriados = list(feriados_br.keys())

    # 2. Contagem de Dias
    dias_corridos = (data_vencimento - data_liquidacao).days
    dias_uteis = np.busday_count(
        data_liquidacao, 
        data_vencimento, 
        holidays=lista_feriados
    )
    
    # 3. Matemática Financeira
    prazo_anos = dias_uteis / 252
    pu_calculado = 1000 / ((1 + taxa_usuario_aa)**prazo_anos)
    
    duration_macaulay = prazo_anos
    duration_modificada = duration_macaulay / (1 + taxa_usuario_aa)

    # 4. Retorno Estruturado para o Front-end
    return {
        "titulo": "LTN",
        "dias_corridos": int(dias_corridos),
        "dias_uteis": int(dias_uteis),
        "pu": round(pu_calculado, 6),
        "duration": round(duration_macaulay, 4),
        "duration_modificada": round(duration_modificada, 4),
        "taxa_indicativa_anbima": taxa_anbima_aa
    }

# --- Teste de Mesa ---
if __name__ == "__main__":
    # Exemplo: Liquidação hoje, Vencimento 01/01/2028, Taxa do usuário 11,50%
    hoje = date(2026, 8, 20)
    vencimento = date(2028, 1, 1)
    
    resultado = calcular_ltn(hoje, vencimento, 0.1150, 0.1145)
    print(resultado)