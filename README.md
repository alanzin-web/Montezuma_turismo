# Portal Turístico de Montezuma — protótipo front-end

## Como executar
1. Extraia a pasta `montezuma-turismo`.
2. Abra `index.html` em um navegador moderno. Não é necessário instalar dependências.
3. Para uma experiência local mais confiável, rode um servidor estático na pasta (por exemplo, `python -m http.server 8000`) e abra `http://localhost:8000`.

## O que está implementado
- Página responsiva em HTML e CSS, com paleta verde e neutra, preservando “Welcome Montezuma” em inglês.
- Alternância de conteúdo entre português e inglês.
- Filtros e busca na área de atrativos, agora com Parque Estadual, Serra do Pau d’Arco, Serra da Macaúba, Pequizeirão, Igreja Matriz e Mercado Municipal.
- Destinos turísticos específicos e meios de transporte no planejador de rotas.
- Carrossel automático com foto e descrição lado a lado, navegação no topo e créditos/licenças clicáveis.
- Fotografias reais nos oito cards de atrativos, com crédito ou fonte indicada em cada imagem.
- Seção de planejamento de rotas posicionada imediatamente antes do rodapé.
- Painel de informações do Balneário.
- Planejador de rota: escolha o destino e o meio de transporte, informe a origem (opcional) e abra o trajeto no Google Maps.
- Mini mapa de referência da sede de Montezuma pelo OpenStreetMap; o mapa externo busca o atrativo selecionado.
- Comentários salvos no `localStorage` do navegador.
- Textos de aviso para deixar claro que endereços, horários, rotas e estabelecimentos reais precisam ser verificados.

## Limitações importantes
Este é um protótipo front-end. Não há servidor, banco de dados, autenticação, cadastro administrativo persistente nem moderação centralizada. Os comentários ficam apenas no navegador em que foram publicados. Os mapas e rotas abrem serviços externos e precisam de internet; o mini mapa marca a sede municipal e não representa um levantamento detalhado dos atrativos.

A galeria apresenta sete cenas: cinco fotos do Wikimedia Commons (cidade, Serra das Macaúbas, trilha, Rio Pardo e carro de boi) com créditos e links de licença; e duas imagens do Balneário publicadas pela Prefeitura de Montezuma, cuja página não informa a autoria individual. Os cards usam imagens reais com créditos visíveis; a foto da árvore de pequi é uma referência, não do exemplar da Roça do Mato; as fotos da Igreja Matriz e do arroz com pequi foram enviadas pelo usuário. A foto da entrada do Parque Estadual usa uma imagem do acervo Viagem Kombinada, com crédito e link de origem no card. A imagem indicada para a serra permanece pendente porque a fonte oficial está temporariamente em manutenção. A seção de boas-vindas usa o mapa enviado pelo usuário, que mantém a atribuição © Mapcreator e © OpenStreetMap no próprio arquivo e no crédito da página. As imagens externas dependem de internet.

## Requisitos resumidos
### Funcionais
- RF01: exibir a página inicial com destaque para o Balneário.
- RF02: alternar o idioma entre português e inglês.
- RF03: pesquisar e filtrar os atrativos apresentados.
- RF04: apresentar avisos e informações de visitação a confirmar.
- RF05: permitir enviar origem, destino e meio de transporte para consulta de rota no Google Maps, com mini mapa de referência.
- RF06: permitir registrar e excluir comentários localmente no navegador.
- RF07: oferecer navegação para história, experiências, hospedagem e gastronomia.

### Não funcionais
- RNF01: interface responsiva para computador e celular.
- RNF02: contraste legível, foco visível e rótulos acessíveis nos controles.
- RNF03: navegação simples e consistente.
- RNF04: não apresentar dados turísticos não verificados como fatos confirmados.
- RNF05: separar estrutura (HTML), apresentação (CSS) e comportamento (JavaScript).

## Regras de negócio do enunciado
- RN01: o portal deve oferecer português e inglês.
- RN02: o Balneário deve ser destacado e servir como referência principal das rotas.
- RN03: ponto turístico cadastrado precisa de nome, descrição, localização e categoria.
- RN04: contatos só devem aparecer quando disponíveis e verificados.
- RN05: restaurantes, lanchonetes e hospedagens devem informar localização e acesso.
- RN06: rotas devem indicar origem e destino.
- RN07: imagens devem ser organizadas por atrativo, categoria ou evento.
- RN08: conteúdo histórico e turístico deve ser administrável.
- RN09: somente pessoas autorizadas podem alterar conteúdo administrativo.
- RN10: comentários devem ter ponto turístico, autor e data.
- RN11: comentários inadequados devem poder ser moderados.
- RN12: redes sociais devem apontar para páginas oficiais/verificadas.
- RN13: conteúdo deve ser legível e intuitivo em dispositivos móveis e computadores.
- RN14: os idiomas devem manter consistência de conteúdo.

## Diagramas UML (Mermaid)
Os diagramas abaixo podem ser colados em um editor compatível com Mermaid para visualização e edição.

### 1. Casos de uso
```mermaid
flowchart LR
  turista[Visitante / Turista] --- site((Portal Turístico))
  cadastrado[Usuário cadastrado] --- site
  admin[Administrador / Coordenação] --- site
  mapas[Serviço externo de mapas] --- site
  site --- inicio[Consultar página inicial]
  site --- idioma[Selecionar idioma]
  site --- atrativos[Consultar pontos turísticos]
  site --- balneario[Consultar Balneário]
  site --- galeria[Visualizar galeria]
  site --- historia[Consultar história e cultura]
  site --- comer[Pesquisar restaurantes e lanchonetes]
  site --- ficar[Pesquisar hospedagens]
  site --- rotas[Consultar rotas]
  site --- contatos[Consultar contatos]
  site --- comentarios[Consultar comentários]
  cadastrado --- publicar[Publicar / editar / excluir próprio comentário]
  admin --- gerenciar[Gerenciar atrativos, galerias, rotas e estabelecimentos]
  admin --- bilinguismo[Gerenciar conteúdo bilíngue]
  admin --- moderar[Moderar comentários]
```

### 2. Diagrama de classes
```mermaid
classDiagram
  class Usuario {+int id +string nome +string email +string senhaHash +string perfil +publicarComentario()}
  class Administrador {+gerenciarConteudo() +moderarComentario()}
  class PontoTuristico {+int id +string nome +string descricao +string categoria +string endereco +float latitude +float longitude +string telefone +bool destaque}
  class Balneario
  class RotaTuristica {+int id +string origem +string destino +float distancia +string duracaoEstimada +string descricao}
  class Estabelecimento {+int id +string nome +string endereco +string telefone +string categoria +float latitude +float longitude}
  class Restaurante
  class Lanchonete
  class Hospedagem {+string tipoHospedagem +string informacoesReserva}
  class Galeria {+int id +string titulo +string descricao +string categoria}
  class Imagem {+int id +string url +string legenda +string textoAlternativo}
  class ConteudoHistorico {+int id +string titulo +string texto +string idioma +string fonte}
  class Comentario {+int id +string texto +datetime dataCriacao +string statusModeracao}
  class RedeSocial {+int id +string plataforma +string url}
  class Idioma {+string codigo +string nome}
  Usuario <|-- Administrador
  PontoTuristico <|-- Balneario
  Estabelecimento <|-- Restaurante
  Estabelecimento <|-- Lanchonete
  Estabelecimento <|-- Hospedagem
  Usuario "1" --> "0..*" Comentario : publica
  PontoTuristico "1" --> "0..*" Comentario : recebe
  PontoTuristico "1..*" -- "0..*" Galeria : associa
  Galeria "1" *-- "1..*" Imagem : contém
  RotaTuristica "0..*" --> "1" PontoTuristico : origem/destino
  Estabelecimento "1" --> "0..*" RedeSocial : divulga
  ConteudoHistorico "0..*" --> "1" Idioma : versão
```

### 3. Diagrama de atividades
```mermaid
flowchart TD
  A([Início]) --> B[Acessar o site]
  B --> C[Selecionar idioma]
  C --> D[Visualizar página inicial]
  D --> E{Escolher conteúdo}
  E -->|Balneário| F[Consultar Balneário]
  E -->|Outro atrativo| G[Consultar ponto turístico]
  F --> H{O que deseja consultar?}
  G --> H
  H -->|Galeria| I[Visualizar imagens]
  H -->|História| J[Consultar história e cultura]
  H -->|Contato| K[Consultar contatos verificados]
  H -->|Rota| L[Selecionar destino]
  L --> M[Consultar opções de rota]
  I --> N[Consultar serviços próximos]
  J --> N
  K --> N
  M --> N
  N --> O[Visualizar informações disponíveis]
  O --> P([Fim])
```

### 4. Diagrama de sequência
```mermaid
sequenceDiagram
  actor Turista
  participant UI as Interface do site
  participant PT as Serviço de pontos turísticos
  participant RT as Serviço de rotas
  participant Mapas as Serviço externo de mapas
  Turista->>UI: Seleciona rota a partir do Balneário
  UI->>PT: Consultar Balneário e destino
  PT-->>UI: Origem e destino cadastrados
  UI->>RT: Solicitar rota (origem, destino)
  RT->>Mapas: Consultar caminho (se integrado)
  Mapas-->>RT: Caminho e dados disponíveis
  RT-->>UI: Resultado da rota
  UI-->>Turista: Exibir rota e observações
```

### 5. Diagrama de objetos (dados fictícios)
```mermaid
flowchart LR
  B["balneario1:Balneario<br/>nome = Exemplo ilustrativo"]
  R["rota1:RotaTuristica<br/>origem = balneario1<br/>destino = destino fictício"]
  E["restaurante1:Restaurante<br/>cadastro fictício"]
  H["hospedagem1:Hospedagem<br/>cadastro fictício"]
  G["galeria1:Galeria<br/>galeria de demonstração"]
  C["comentario1:Comentario<br/>comentário de demonstração"]
  B --> R
  B --> G
  B --> C
  R -. exemplo de proximidade .-> E
  R -. exemplo de proximidade .-> H
```

### 6. Diagrama de componentes
```mermaid
flowchart TB
  UI[Interface web responsiva]
  LANG[Módulo de idiomas]
  TOUR[Módulo de pontos turísticos]
  ROUTE[Módulo de rotas e mapas]
  GALLERY[Módulo de galerias]
  BIZ[Módulo de estabelecimentos]
  COMMENTS[Módulo de comentários]
  ADMIN[Painel administrativo]
  DB[(Banco de dados)]
  MAPS[Serviço externo de mapas]
  UI --> LANG
  UI --> TOUR
  UI --> ROUTE
  UI --> GALLERY
  UI --> BIZ
  UI --> COMMENTS
  ADMIN --> TOUR
  ADMIN --> GALLERY
  ADMIN --> ROUTE
  ADMIN --> BIZ
  ADMIN --> COMMENTS
  LANG --> DB
  TOUR --> DB
  ROUTE --> DB
  GALLERY --> DB
  BIZ --> DB
  COMMENTS --> DB
  ROUTE -. integração opcional .-> MAPS
```

### 7. Diagrama de implantação
```mermaid
flowchart LR
  D[Computador ou celular] --> N[Navegador web]
  N -->|HTTPS| S[Servidor da aplicação]
  S --> DB[(Servidor de banco de dados)]
  S -. integração opcional .-> M[Serviço externo de mapas]
```

## Introdução e objetivo geral
O projeto propõe um portal turístico bilíngue para divulgar Montezuma, Minas Gerais, valorizando o Balneário, os atrativos naturais, a história, a cultura e os serviços locais. O objetivo é reunir informações verificadas em uma interface acessível, responsiva e simples de usar.

## Conclusão
O protótipo apresenta a estrutura visual e algumas interações do portal. Para se tornar um sistema completo, será necessário desenvolver o back-end, banco de dados, autenticação, painel administrativo, integração de mapas, cadastro real de estabelecimentos e processo de verificação e moderação de conteúdo.


## Atualização de fotos, atrativos e rotas
- O logo enviado pelo usuário está em logo-montezuma.jpeg e também é usado como favicon.
- O carrossel tem sete cenas, narração curta, avanço automático mais rápido e controles sobre a base da foto.
- As fotos do Balneário vêm da galeria oficial da Prefeitura. Como o fotógrafo individual não é indicado na página municipal, os créditos identificam a Prefeitura e deixam essa informação explícita.
- As paisagens do Wikimedia Commons mantêm links para o arquivo, autor e licença junto da imagem.
- A grade reúne dez pontos, incluindo Mina de Ametista e nascente do Rio Pardo; cada card preseleciona o destino no formulário de rota para o Google Maps.
- As fotos da Igreja Matriz e do prato de arroz com pequi foram enviadas pelo usuário e recebem crédito correspondente.

## Painel administrativo
- Clique em **Editar o site**, entre com a senha e toque diretamente no texto ou na foto que deseja trocar.
- Faça a alteração na janela que abrir e toque em **Salvar este texto** ou **Salvar esta foto**.
- A senha inicial é `Montezuma2026!`. No modo de edição, use **Trocar senha** para escolher outra.
- **Salvar alterações** guarda o conteúdo neste navegador. Para atualizar o site que os visitantes veem, é necessário publicar as mudanças no projeto.
- Este painel está no próprio navegador e a senha pode ser descoberta por alguém com acesso ao código do site. Use apenas para demonstração; para proteger um site público é necessário autenticação no servidor.

## Edição online com Supabase
1. Crie um projeto em https://supabase.com/.
2. Execute `supabase/schema.sql` no SQL Editor.
3. Em Authentication > Users, crie a conta administrativa. Mantenha o cadastro público desativado.
4. Preencha Project URL e a chave publicável em `supabase-config.js`.
5. Publique os arquivos atualizados no host do portal.
6. Entre em **Editar o site** com o e-mail e a senha criados no Supabase.
Textos e imagens são lidos publicamente; somente usuários autenticados podem gravar. Não coloque a chave service_role no front-end.
