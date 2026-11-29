// Formulário de cadastro/edição de paciente (UC-2), usado na tela Pacientes e no agendamento (extend).
import { useState } from 'react';
import { api } from '../api';
import { cpfBR, hoje, mascaraCpf, mascaraTelefone } from '../formato';
import { Aviso } from './ui';

export default function FormPaciente({ paciente, onSalvo, onCancelar }) {
  const [dados, setDados] = useState({
    nome: paciente?.nome || '',
    cpf: paciente ? cpfBR(paciente.cpf) : '',
    telefone: paciente?.telefone || '',
    data_nascimento: paciente?.data_nascimento || '',
  });
  const [erro, setErro] = useState('');
  const [salvando, setSalvando] = useState(false);

  const campo = (nome, mascara) => (e) =>
    setDados({ ...dados, [nome]: mascara ? mascara(e.target.value) : e.target.value });

  async function salvar(e) {
    e.preventDefault();
    setErro('');
    setSalvando(true);
    try {
      const salvo = paciente
        ? await api.put(`/pacientes/${paciente.id}`, dados)
        : await api.post('/pacientes', dados);
      onSalvo(salvo);
    } catch (err) {
      setErro(err.message);
    } finally {
      setSalvando(false);
    }
  }

  return (
    <form onSubmit={salvar} className="formulario">
      <Aviso>{erro}</Aviso>
      <label>
        Nome completo
        <input value={dados.nome} onChange={campo('nome')} required autoFocus maxLength={100} />
      </label>
      <div className="linha">
        <label>
          CPF
          <input value={dados.cpf} onChange={campo('cpf', mascaraCpf)} required placeholder="000.000.000-00" inputMode="numeric" />
        </label>
        <label>
          Telefone
          <input
            value={dados.telefone}
            onChange={campo('telefone', mascaraTelefone)}
            required
            placeholder="(84) 99999-9999"
            inputMode="tel"
          />
        </label>
      </div>
      <label>
        Data de nascimento
        <input type="date" value={dados.data_nascimento} onChange={campo('data_nascimento')} required max={hoje()} />
      </label>
      <div className="acoes-form">
        <button type="button" className="botao fantasma" onClick={onCancelar}>
          Cancelar
        </button>
        <button className="botao" disabled={salvando}>
          {salvando ? 'Salvando…' : 'Salvar paciente'}
        </button>
      </div>
    </form>
  );
}
