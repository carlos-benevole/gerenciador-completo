import React, { useState, useEffect } from 'react';
import { supabase } from './supabase';

type Titulo = 'LTN' | 'NTN-F' | 'NTN-B' | 'LFT' | 'NTN-C';

interface Resultado {
  pu: number;
  dias_uteis: number;
  dias_corridos: number;
  duration: number;
  duration_modificada: number;
  taxa_anbima: number;
}

export default function CalculadoraTPF() {
  const [tipo, setTipo] = useState<Titulo>('LTN');
  const [vencimentoSelecionado, setVencimentoSelecionado] = useState('');
  const [taxaUsuario, setTaxaUsuario] = useState('');
  const [resultado, setResultado] = useState<Resultado | null>(null);
  const [vencimentos, setVencimentos] = useState<{ data: string; taxa: number }[]>([]);
  const [loading, setLoading] = useState(false);

  // 1. Busca os vencimentos no Supabase ao trocar o título
  useEffect(() => {
    async function fetchVencimentos() {
      setLoading(true);
      const { data, error } = await supabase
        .from('titulos_mercado_secundario')
        .select('data_vencimento, taxa_indicativa')
        .eq('titulo', tipo)
        .order('data_vencimento', { ascending: true });

      if (data) {
        setVencimentos(data.map(d => ({ data: d.data_vencimento, taxa: d.taxa_indicativa })));
        setVencimentoSelecionado('');
      }
      setLoading(false);
    }
    fetchVencimentos();
  }, [tipo]);

  // 2. Motor de Dias Úteis (Simplificado - Base para expansão de feriados)
  const contarDiasUteis = (inicio: Date, fim: Date) => {
    let count = 0;
    let atual = new Date(inicio);
    // Para precisão 100% ANBIMA, você adicionará um array de feriados depois
    while (atual < fim) {
      atual.setDate(atual.getDate() + 1);
      const diaSemana = atual.getDay();
      if (diaSemana !== 0 && diaSemana !== 6) {
        count++;
      }
    }
    return count;
  };

  // 3. Lógica Matemática da LTN
  const handleCalcular = (e: React.FormEvent) => {
    e.preventDefault();
    if (!vencimentoSelecionado || !taxaUsuario) return;

    const tituloRef = vencimentos.find(v => v.data === vencimentoSelecionado);
    const taxaAnbima = tituloRef?.taxa || 0;
    const taxaDecimal = parseFloat(taxaUsuario) / 100;

    const dataHoje = new Date();
    dataHoje.setHours(0, 0, 0, 0); // Liquidação padrão D+0
    const dataVenc = new Date(vencimentoSelecionado);
    dataVenc.setHours(0, 0, 0, 0); // Ajuste de fuso

    const diasCorridos = Math.floor((dataVenc.getTime() - dataHoje.getTime()) / (1000 * 60 * 60 * 24));
    const diasUteis = contarDiasUteis(dataHoje, dataVenc);
    
    const prazoAnos = diasUteis / 252;
    const pu = 1000 / Math.pow(1 + taxaDecimal, prazoAnos);
    
    const duration = prazoAnos;
    const durationModificada = duration / (1 + taxaDecimal);

    setResultado({
      pu,
      dias_uteis: diasUteis,
      dias_corridos: diasCorridos,
      duration: parseFloat(duration.toFixed(4)),
      duration_modificada: parseFloat(durationModificada.toFixed(4)),
      taxa_anbima: taxaAnbima
    });
  };

  const temCupom = tipo === 'NTN-F' || tipo === 'NTN-B' || tipo === 'NTN-C';

  return (
    <div className="min-h-screen bg-gray-50 p-8 font-sans text-gray-800">
      <div className="max-w-4xl mx-auto bg-white rounded-xl shadow-lg p-6">
        <h1 className="text-2xl font-bold text-blue-900 mb-6">Calculadora de Títulos Públicos</h1>
        
        <form onSubmit={handleCalcular} className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
          <div>
            <label className="block text-sm font-semibold mb-1">Título</label>
            <select 
              className="w-full border p-2 rounded"
              value={tipo} 
              onChange={(e) => setTipo(e.target.value as Titulo)}
            >
              <option value="LTN">LTN</option>
              <option value="NTN-F">NTN-F</option>
              <option value="NTN-B">NTN-B</option>
              <option value="LFT">LFT</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-semibold mb-1">Vencimento</label>
            <select 
              className="w-full border p-2 rounded"
              value={vencimentoSelecionado} 
              onChange={(e) => setVencimentoSelecionado(e.target.value)}
              disabled={loading || vencimentos.length === 0}
              required
            >
              <option value="" disabled>{loading ? 'Carregando...' : 'Selecione...'}</option>
              {vencimentos.map(v => (
                <option key={v.data} value={v.data}>
                  {v.data} (Ref: {v.taxa}%)
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-semibold mb-1">Sua Taxa (% a.a.)</label>
            <input 
              type="number" 
              step="0.0001" 
              className="w-full border p-2 rounded"
              value={taxaUsuario} 
              onChange={(e) => setTaxaUsuario(e.target.value)}
              placeholder="Ex: 11.50"
              required
            />
          </div>

          <div className="flex items-end">
            <button type="submit" className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-2 rounded">
              Calcular
            </button>
          </div>
        </form>

        {resultado && (
          <div className="space-y-6 border-t pt-6">
            <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
              <div className="bg-blue-50 p-4 rounded border">
                <span className="block text-sm text-gray-500">P.U. Calculado</span>
                <span className="text-2xl font-bold text-blue-700">R$ {resultado.pu.toFixed(6)}</span>
              </div>
              <div className="bg-gray-50 p-4 rounded border">
                <span className="block text-sm text-gray-500">Dias Úteis / Corridos</span>
                <span className="text-xl font-semibold">{resultado.dias_uteis} / {resultado.dias_corridos}</span>
              </div>
              <div className="bg-gray-50 p-4 rounded border">
                <span className="block text-sm text-gray-500">Taxa ANBIMA (Ref)</span>
                <span className="text-xl font-semibold">{resultado.taxa_anbima}%</span>
              </div>
            </div>

            {temCupom && (
              <div className="mt-6 p-4 border rounded bg-yellow-50 text-yellow-800">
                ⚠️ O cálculo do fluxo de cupons para {tipo} será implementado na próxima etapa.
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}