import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Política de privacidade',
  description: 'Como o XadrezMineiros coleta, usa e protege os seus dados pessoais.',
};

const CONTATO = 'xadrez@proximoturno.com.br';
const ATUALIZADA_EM = '7 de dezembro de 2026';

function Secao({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <section className="mt-8">
      <h2 className="font-titulo text-xl text-texto">{titulo}</h2>
      <div className="mt-3 space-y-3">{children}</div>
    </section>
  );
}

export default function Privacidade() {
  return (
    <article className="mx-auto max-w-3xl px-4 pt-8 pb-16 leading-relaxed text-texto sm:pt-12">
      <h1 className="font-titulo text-3xl sm:text-4xl">Política de privacidade</h1>
      <p className="mt-2 text-sm text-secundario">Atualizada em {ATUALIZADA_EM}.</p>

      <p className="mt-6">
        O XadrezMineiros (<strong>xadrez.proximoturno.com.br</strong>) organiza torneios de xadrez:
        inscrições, emparceiramentos, resultados e classificação. Esta política explica quais dados
        pessoais tratamos, para quê e quais são os seus direitos, conforme a Lei Geral de Proteção
        de Dados (Lei nº 13.709/2018, LGPD).
      </p>

      <Secao titulo="1. Dados que coletamos">
        <ul className="list-disc space-y-2 pl-6">
          <li>
            <strong>Conta:</strong> nome, e-mail e, se você criar a conta com e-mail e senha, a
            senha (guardada só como hash; ninguém consegue lê-la).
          </li>
          <li>
            <strong>Login com Google:</strong> quando você escolhe entrar com o Google, recebemos
            dele apenas o seu nome, e-mail e foto de perfil (escopos <code>openid</code>,{' '}
            <code>email</code> e <code>profile</code>), além dos códigos de acesso que o Google
            emite para concluir o login. Não acessamos seus contatos, arquivos, agenda ou qualquer
            outro dado da sua conta Google.
          </li>
          <li>
            <strong>Perfil de jogador:</strong> sexo, data de nascimento, rating e, quando informado
            pela organização, CPF. Esses dados são usados para as categorias dos torneios e para
            identificar o jogador sem confusão entre homônimos.
          </li>
          <li>
            <strong>Telefone (opcional):</strong> se você informar, a organização pode usá-lo para
            falar com você sobre os torneios. Não o usamos para propaganda nem o repassamos.
          </li>
          <li>
            <strong>Cidade (opcional):</strong> se você informar, a organização sabe de onde vêm os
            participantes dos torneios.
          </li>
          <li>
            <strong>Participação em torneios:</strong> inscrições, partidas, resultados, pontos e
            colocação.
          </li>
          <li>
            <strong>Dados técnicos de sessão:</strong> endereço IP e navegador usados no login,
            guardados junto da sessão por segurança.
          </li>
        </ul>
      </Secao>

      <Secao titulo="2. Para que usamos">
        <ul className="list-disc space-y-2 pl-6">
          <li>Criar e manter a sua conta e permitir o login;</li>
          <li>Inscrever você em torneios, gerar rodadas e publicar resultados e classificação;</li>
          <li>Enviar e-mails do próprio serviço, como o link de redefinição de senha;</li>
          <li>Proteger o site contra acessos indevidos.</li>
        </ul>
        <p>
          Não usamos os seus dados para publicidade, não os vendemos e não criamos perfis de
          comportamento. Os dados recebidos do Google são usados somente para autenticar você neste
          site.
        </p>
      </Secao>

      <Secao titulo="3. O que fica público">
        <p>
          Nas páginas dos torneios aparecem o <strong>nome</strong>, o <strong>rating</strong>, as
          partidas, os resultados e a classificação de cada jogador inscrito, pois isso é a própria
          natureza de um torneio.{' '}
          <strong>
            E-mail, telefone, cidade, CPF, data de nascimento e sexo nunca são exibidos publicamente
          </strong>
          : só a organização (administradores do site) os vê.
        </p>
      </Secao>

      <Secao titulo="4. Compartilhamento">
        <p>Compartilhamos dados apenas com quem é necessário para o serviço funcionar:</p>
        <ul className="list-disc space-y-2 pl-6">
          <li>
            <strong>Google</strong>, somente se você escolher entrar com ele;
          </li>
          <li>
            <strong>Provedor de e-mail</strong>, para entregar as mensagens do serviço ao seu
            endereço;
          </li>
          <li>
            <strong>Provedor de hospedagem</strong>, onde ficam o site e o banco de dados.
          </li>
        </ul>
        <p>Também podemos fornecer dados quando exigido por lei ou ordem judicial.</p>
      </Secao>

      <Secao titulo="5. Cookies">
        <p>
          Usamos apenas os cookies necessários para manter você conectado (cookie de sessão). Não
          usamos cookies de publicidade nem ferramentas de rastreamento de terceiros.
        </p>
      </Secao>

      <Secao titulo="6. Por quanto tempo guardamos">
        <p>
          Os dados da conta ficam guardados enquanto ela existir. Se você pedir a exclusão, apagamos
          a conta e os dados pessoais do perfil. Os resultados de torneios já disputados podem ser
          mantidos com o seu nome, como registro histórico das competições (legítimo interesse), a
          menos que você peça a anonimização.
        </p>
      </Secao>

      <Secao titulo="7. Segurança">
        <p>
          O site usa conexão criptografada (HTTPS), senhas guardadas como hash e acesso aos dados
          restritos por perfil: dados sensíveis só são acessíveis aos administradores.
        </p>
      </Secao>

      <Secao titulo="8. Menores de idade">
        <p>
          Torneios de xadrez podem ter jogadores menores de idade. Nesses casos, o cadastro deve ser
          feito ou autorizado pelo responsável legal, que pode exercer os direitos descritos abaixo
          em nome do menor.
        </p>
      </Secao>

      <Secao titulo="9. Seus direitos">
        <p>
          Pela LGPD, você pode a qualquer momento: confirmar se tratamos seus dados, acessá-los,
          corrigi-los, pedir a anonimização ou exclusão, pedir a portabilidade, saber com quem foram
          compartilhados e revogar o consentimento. Você mesmo pode corrigir nome, sexo, data de
          nascimento, rating, telefone e cidade em{' '}
          <Link href="/perfil" className="font-medium text-destaque hover:underline">
            Meu perfil
          </Link>
          . Para os demais pedidos, escreva para{' '}
          <a href={`mailto:${CONTATO}`} className="font-medium text-destaque hover:underline">
            {CONTATO}
          </a>
          .
        </p>
        <p>
          Se você entrou com o Google, também pode remover o acesso do XadrezMineiros à sua conta em{' '}
          <a
            href="https://myaccount.google.com/permissions"
            className="font-medium text-destaque hover:underline"
            target="_blank"
            rel="noopener noreferrer"
          >
            myaccount.google.com/permissions
          </a>
          .
        </p>
      </Secao>

      <Secao titulo="10. Alterações e contato">
        <p>
          Podemos atualizar esta política; a data no topo indica a versão em vigor. Dúvidas sobre
          privacidade:{' '}
          <a href={`mailto:${CONTATO}`} className="font-medium text-destaque hover:underline">
            {CONTATO}
          </a>
          .
        </p>
      </Secao>
    </article>
  );
}
