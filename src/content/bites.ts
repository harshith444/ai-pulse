export type BiteType = 'fact' | 'how' | 'guess' | 'myth'

export interface Bite {
  id: string
  type: BiteType
  hook: string // the question or claim, shown big
  body: string // the explanation: why the answer is right
  big?: string // a big number or word for 'fact' cards
  steps?: string[] // 'how' cards: 3 tiny steps
  options?: string[] // 'guess' cards
  answer?: number // 'guess': index of the right option
  isMyth?: boolean // 'myth': true if the statement is a myth
  ref?: { label: string; url?: string } // "Learn more": a paper, docs page or a search for the source
  storyId?: string | null
}

const W = (page: string) => `https://en.wikipedia.org/wiki/${page}`
const ARXIV = (id: string) => `https://arxiv.org/abs/${id}`

/** Hand-checked question bank. Shown when the day's new questions run out, so you can always play more. */
export const EVERGREEN: Bite[] = [
  /* ---------- language models ---------- */
  {
    id: 'e-next-word', type: 'guess', hook: 'How does a model like ChatGPT write a sentence?',
    options: ['It plans the whole answer, then types it', 'One token at a time, each time predicting the next one', 'It copies a matching answer from the internet'], answer: 1,
    body: 'A language model predicts the most likely next token, adds it to the text, and repeats. A long answer is thousands of these predictions in a row. That is also why it can drift: each step only sees what came before.',
    ref: { label: 'Large language model (Wikipedia)', url: W('Large_language_model') },
  },
  {
    id: 'e-tokens', type: 'fact', big: '¾', hook: 'Models read tokens, not words.',
    body: 'A token is a piece of a word. In English, one token is roughly three quarters of a word, so 100 words is about 130 tokens. Context limits and prices are counted in tokens, not words.',
    ref: { label: 'Large language model: tokenization', url: W('Large_language_model') },
  },
  {
    id: 'e-pretrain', type: 'guess', hook: 'What task does a GPT-style model learn during pre-training?',
    options: ['Answering questions written by humans', 'Predicting the next token in huge amounts of text', 'Classifying text as true or false'], answer: 1,
    body: 'Pre-training is self-supervised: the "label" is simply the next token in real text, so no human labelling is needed. Skills like summarizing or answering questions appear later, after instruction tuning on top of this base.',
    ref: { label: 'Generative pre-trained transformer', url: W('Generative_pre-trained_transformer') },
  },
  {
    id: 'e-gpt', type: 'guess', hook: 'What does GPT stand for?',
    options: ['General Purpose Technology', 'Generative Pre-trained Transformer', 'Global Prediction Tool'], answer: 1,
    body: 'Generative: it creates text. Pre-trained: it first learns from huge amounts of text. Transformer: the neural network design inside it, introduced in 2017.',
    ref: { label: 'Generative pre-trained transformer', url: W('Generative_pre-trained_transformer') },
  },
  {
    id: 'e-temperature', type: 'fact', big: '0 → 1', hook: '"Temperature" is the randomness knob.',
    body: 'At temperature 0 the model almost always picks its most likely next token, so answers are steady and repeatable. Higher temperature flattens the probabilities, so less likely tokens get picked more often and answers vary more.',
    ref: { label: 'Softmax function (temperature)', url: W('Softmax_function') },
  },
  {
    id: 'e-topp', type: 'guess', hook: 'What does top-p (nucleus) sampling do?',
    options: ['Always picks the single most likely token', 'Samples from the smallest set of tokens whose probabilities add up to p', 'Picks p random tokens and averages them'], answer: 1,
    body: 'With top-p = 0.9, the model keeps the most likely tokens until their probabilities sum to 90%, then samples only from those. It cuts off the long tail of unlikely tokens while still allowing variety.',
    ref: { label: 'The Curious Case of Neural Text Degeneration (paper)', url: ARXIV('1904.09751') },
  },
  {
    id: 'e-context', type: 'fact', big: 'in + out', hook: 'The context window counts your prompt AND the answer.',
    body: 'A model can only consider a fixed number of tokens at once. Instructions, chat history, documents and the reply being written all share that space. When it fills up, older content must be dropped or summarized.',
    ref: { label: 'Large language model: context window', url: W('Large_language_model') },
  },
  {
    id: 'e-facts-db', type: 'myth', isMyth: true, hook: 'A language model looks facts up in a stored database.',
    body: 'Myth. Knowledge is spread across billions of learned weights, not stored as records to look up. That is why a model can be confidently wrong, and why RAG adds a real lookup step from your documents.',
    ref: { label: 'Hallucination (artificial intelligence)', url: W('Hallucination_(artificial_intelligence)') },
  },
  {
    id: 'e-hallucination', type: 'fact', big: '?!', hook: 'AI can be confidently wrong. It is called hallucination.',
    body: 'A model produces text that sounds likely, not text it has checked. Giving it source documents and asking it to quote them, or letting it say "I don\'t know", makes answers much more reliable.',
    ref: { label: 'Hallucination (artificial intelligence)', url: W('Hallucination_(artificial_intelligence)') },
  },
  {
    id: 'e-search', type: 'myth', isMyth: true, hook: 'AI models search the internet every time they answer.',
    body: 'Myth. A model answers from what it learned in training, up to a cut-off date. It only searches the web when the app gives it a search tool and it decides to use it.',
    ref: { label: 'Large language model', url: W('Large_language_model') },
  },
  {
    id: 'e-memory', type: 'myth', isMyth: true, hook: 'A chatbot learns from every conversation you have with it.',
    body: 'Myth. The model\'s weights do not change while you chat. It only "remembers" what is inside the current context window. Some apps add a memory feature that saves notes and pastes them back into later chats.',
    ref: { label: 'Large language model', url: W('Large_language_model') },
  },

  /* ---------- transformers and attention ---------- */
  {
    id: 'e-2017', type: 'fact', big: '2017', hook: 'Almost every chatbot today comes from one 2017 paper.',
    body: 'Google researchers published "Attention Is All You Need", which introduced the Transformer. It dropped recurrence, so all tokens can be processed in parallel on GPUs. GPT, Claude, Gemini and Llama all build on this design.',
    ref: { label: 'Attention Is All You Need (paper)', url: ARXIV('1706.03762') },
  },
  {
    id: 'e-attention', type: 'how', hook: 'How self-attention decides what to focus on',
    steps: ['Each token makes a query, a key and a value', 'Query × every key gives a relevance score', 'Softmax the scores, then blend the values'],
    body: 'Every token asks "who is relevant to me?" by comparing its query with all keys. The scores become weights, and the token\'s new meaning is a weighted mix of the values. This is how "it" can link back to the right noun.',
    ref: { label: 'Attention Is All You Need (paper)', url: ARXIV('1706.03762') },
  },
  {
    id: 'e-position', type: 'guess', hook: 'Why do transformers need positional encodings?',
    options: ['To make the model smaller', 'Because attention alone does not know word order', 'To speed up the softmax'], answer: 1,
    body: 'Attention compares every token with every other token, but on its own it treats the input like a bag of words. Positional encodings add order information, so "dog bites man" differs from "man bites dog".',
    ref: { label: 'Attention Is All You Need (paper)', url: ARXIV('1706.03762') },
  },
  {
    id: 'e-n2', type: 'fact', big: 'n²', hook: 'Doubling the input length roughly quadruples attention work.',
    body: 'Standard self-attention compares every token with every other token, so cost grows with the square of sequence length. That is why long context is expensive, and why so much research targets more efficient attention.',
    ref: { label: 'Transformer (deep learning architecture)', url: W('Transformer_(deep_learning_architecture)') },
  },
  {
    id: 'e-softmax', type: 'guess', hook: 'What does a softmax layer output?',
    options: ['A single yes/no answer', 'Probabilities that are all positive and add up to 1', 'The raw scores, unchanged'], answer: 1,
    body: 'Softmax turns any list of scores into a probability distribution. Bigger scores get exponentially bigger shares. It is used for picking the next token and inside attention for turning relevance scores into weights.',
    ref: { label: 'Softmax function', url: W('Softmax_function') },
  },
  {
    id: 'e-kv', type: 'guess', hook: 'Why does a KV cache make text generation faster?',
    options: ['It compresses the model weights', 'It saves past keys and values so they are not recomputed for every new token', 'It skips attention on most layers'], answer: 1,
    body: 'When writing token 500, the keys and values for tokens 1 to 499 have not changed. Caching them avoids recomputing the whole prefix at every step. The price is memory, which grows with sequence length and batch size.',
    ref: { label: 'Search: transformer KV cache', url: 'https://www.google.com/search?q=transformer+KV+cache+explained' },
  },

  /* ---------- training and fine-tuning ---------- */
  {
    id: 'e-rlhf', type: 'how', hook: 'How RLHF turns a raw model into a helpful assistant',
    steps: ['Fine-tune on example answers written by people', 'Train a reward model from human rankings of answers', 'Optimize the model to score higher on that reward'],
    body: 'RLHF (reinforcement learning from human feedback) teaches the model which answers people prefer, not just which text is likely. It was key to making GPT-3 follow instructions as InstructGPT.',
    ref: { label: 'Training language models to follow instructions (InstructGPT)', url: ARXIV('2203.02155') },
  },
  {
    id: 'e-lora', type: 'how', hook: 'How LoRA fine-tunes a huge model cheaply',
    steps: ['Freeze all the original weights', 'Add two small low-rank matrices to chosen layers', 'Train only those small matrices'],
    body: 'The needed change to a weight matrix is assumed to be low-rank, so it can be written as two thin matrices. Trainable parameters drop by orders of magnitude, and the small update can be merged back so inference is not slower.',
    ref: { label: 'LoRA: Low-Rank Adaptation (paper)', url: ARXIV('2106.09685') },
  },
  {
    id: 'e-distill', type: 'fact', big: '🎓', hook: 'A small model can learn from a big model\'s answers.',
    body: 'In distillation, a small "student" model is trained to match the outputs (often the full probability lists) of a large "teacher". The student keeps much of the skill at a fraction of the size and cost.',
    ref: { label: 'Distilling the Knowledge in a Neural Network (paper)', url: ARXIV('1503.02531') },
  },
  {
    id: 'e-quantize', type: 'fact', big: '16 → 4', hook: 'You can shrink a model to about a quarter of its size.',
    body: 'Quantization stores each weight with fewer bits, for example 4 instead of 16. The model needs about 4× less memory and often runs faster, with a small loss in quality. This is how big open models run on laptops.',
    ref: { label: 'Quantization (signal processing)', url: W('Quantization_(signal_processing)') },
  },
  {
    id: 'e-mixed', type: 'guess', hook: 'Why train with mixed precision (FP16/BF16)?',
    options: ['It makes the model more accurate', 'It uses less memory and runs faster, with almost the same accuracy', 'It is required by PyTorch'], answer: 1,
    body: 'Most math runs in 16-bit numbers, which halves memory and uses fast tensor cores, while a 32-bit copy of the weights keeps updates precise. The result is near full-precision accuracy at much higher speed.',
    ref: { label: 'Mixed Precision Training (paper)', url: ARXIV('1710.03740') },
  },
  {
    id: 'e-moe', type: 'guess', hook: 'What does top-k routing do in a mixture-of-experts layer?',
    options: ['Sends each token to only k experts chosen by a router', 'Runs k full copies of the model and votes', 'Keeps the k smallest experts'], answer: 0,
    body: 'A small router scores the experts for each token and activates only the best k. Total parameters can be huge while compute per token stays like a much smaller model. All experts still need to fit in memory.',
    ref: { label: 'Mixture of experts', url: W('Mixture_of_experts') },
  },
  {
    id: 'e-speculative', type: 'how', hook: 'How speculative decoding speeds up a big model',
    steps: ['A small draft model guesses the next few tokens', 'The big model checks all of them in one pass', 'Keep the accepted tokens, fix the first wrong one'],
    body: 'Checking several tokens at once is cheaper for the big model than generating them one by one. With the right acceptance rule, the output follows the same distribution as the big model alone, just faster.',
    ref: { label: 'Fast Inference via Speculative Decoding (paper)', url: ARXIV('2211.17192') },
  },
  {
    id: 'e-bandwidth', type: 'fact', big: 'GB/s', hook: 'Generating text is often limited by memory speed, not math.',
    body: 'For each new token, the GPU must read the model\'s weights from memory. With small batches, moving those weights takes longer than the math itself. That is why memory bandwidth, batching and quantization matter so much.',
    ref: { label: 'Search: LLM inference memory bandwidth bound', url: 'https://www.google.com/search?q=LLM+inference+memory+bandwidth+bound' },
  },

  /* ---------- machine learning basics ---------- */
  {
    id: 'e-overfit', type: 'guess', hook: 'Training loss keeps falling but validation loss rises. What is happening?',
    options: ['Underfitting', 'Overfitting', 'The learning rate is too low'], answer: 1,
    body: 'The model is memorizing the training data instead of learning patterns that generalize. Fixes include more data, regularization such as dropout, a simpler model, or stopping training earlier.',
    ref: { label: 'Overfitting', url: W('Overfitting') },
  },
  {
    id: 'e-biasvar', type: 'how', hook: 'The bias-variance trade-off in three steps',
    steps: ['Too simple a model misses patterns (high bias)', 'Too complex a model memorizes noise (high variance)', 'Pick the complexity with the lowest validation error'],
    body: 'Error on new data comes from both too-simple and too-flexible models. You find the sweet spot by checking validation error as you change model size, features or regularization.',
    ref: { label: 'Bias-variance trade-off', url: W('Bias%E2%80%93variance_tradeoff') },
  },
  {
    id: 'e-precision', type: 'guess', hook: 'A spam filter keeps flagging good emails as spam. Which metric is low?',
    options: ['Precision', 'Recall', 'Training loss'], answer: 0,
    body: 'Precision asks: of everything flagged as spam, how much really was spam? Many good emails flagged means low precision. Recall asks the opposite: of all real spam, how much did we catch?',
    ref: { label: 'Precision and recall', url: W('Precision_and_recall') },
  },
  {
    id: 'e-accuracy', type: 'myth', isMyth: true, hook: 'Accuracy is a good metric when 99% of cases are "normal".',
    body: 'Myth. A model that always says "normal" scores 99% accuracy and catches zero problems. For rare events like fraud, use precision, recall, F1 or the precision-recall curve.',
    ref: { label: 'Precision and recall', url: W('Precision_and_recall') },
  },
  {
    id: 'e-features', type: 'myth', isMyth: true, hook: 'Adding more features always makes a model better.',
    body: 'Myth. Extra features can add noise, make overfitting easier and spread data thin in high dimensions (the curse of dimensionality). Good features beat many features.',
    ref: { label: 'Curse of dimensionality', url: W('Curse_of_dimensionality') },
  },
  {
    id: 'e-gd', type: 'how', hook: 'How gradient descent trains a model',
    steps: ['Measure the error (loss) on a batch of data', 'Compute which way each weight should move (gradient)', 'Move every weight a small step that way, repeat'],
    body: 'The gradient points uphill on the loss surface, so stepping the opposite way lowers the error. The step size is the learning rate. Millions of small steps slowly shape the weights.',
    ref: { label: 'Gradient descent', url: W('Gradient_descent') },
  },
  {
    id: 'e-lr', type: 'guess', hook: 'The learning rate is set much too high. What do you usually see?',
    options: ['Training is slow but steady', 'The loss jumps around or explodes', 'The model overfits perfectly'], answer: 1,
    body: 'Each step overshoots the minimum, so the loss bounces or diverges to huge values (sometimes NaN). Too low a rate is the opposite: stable but very slow. Warm-up and decay schedules help.',
    ref: { label: 'Learning rate', url: W('Learning_rate') },
  },
  {
    id: 'e-scaling', type: 'guess', hook: 'Why scale features to similar ranges before training?',
    options: ['It makes the dataset smaller', 'Gradient descent converges faster and more stably', 'It removes outliers'], answer: 1,
    body: 'If one feature ranges 0–1 and another 0–100,000, the loss surface is stretched and steps zig-zag. Standardizing features makes the surface rounder, so optimization moves straight to the minimum.',
    ref: { label: 'Feature scaling', url: W('Feature_scaling') },
  },
  {
    id: 'e-dropout', type: 'fact', big: '50%', hook: 'Turning neurons off at random makes a network better.',
    body: 'Dropout randomly switches off units during training (the original paper often used 50% for hidden layers). The network cannot rely on any single neuron, so it learns more robust features and overfits less.',
    ref: { label: 'Dropout (JMLR paper)', url: 'https://jmlr.org/papers/v15/srivastava14a.html' },
  },
  {
    id: 'e-crossentropy', type: 'fact', big: '−log p', hook: 'Cross-entropy loss punishes confident wrong answers hard.',
    body: 'The loss is minus the log of the probability given to the right answer. At 0.9 the loss is small; at 0.01 it is large, and it grows without limit as that probability nears 0. This pushes the model to avoid confident mistakes.',
    ref: { label: 'Cross-entropy', url: W('Cross-entropy') },
  },
  {
    id: 'e-holdout', type: 'guess', hook: 'Why keep a test set the model never sees during training?',
    options: ['To make training faster', 'To measure how well it works on new, unseen data', 'Because GPUs require it'], answer: 1,
    body: 'Scores on training data are too optimistic because the model has seen those examples. A held-out test set estimates real-world performance. If you tune on it too often, it stops being unseen.',
    ref: { label: 'Training, validation and test data sets', url: W('Training,_validation,_and_test_data_sets') },
  },

  /* ---------- embeddings, vector search, RAG ---------- */
  {
    id: 'e-embeddings', type: 'how', hook: 'How an app finds "shirts like this one"',
    steps: ['Turn each item into a list of numbers (an embedding)', 'Similar items get nearby numbers', 'Find the stored embeddings closest to your item'],
    body: 'This is how "more like this" works in shopping apps, semantic search, and your wardrobe app. The model that makes embeddings is trained so that similar meaning ends up close together.',
    ref: { label: 'Word embedding', url: W('Word_embedding') },
  },
  {
    id: 'e-cosine', type: 'guess', hook: 'What does cosine similarity compare between two embeddings?',
    options: ['Their lengths', 'The angle between them (their direction)', 'Their number of dimensions'], answer: 1,
    body: 'Cosine similarity is 1 when vectors point the same way, 0 when unrelated, and −1 when opposite. It ignores length, which suits embeddings where direction carries the meaning.',
    ref: { label: 'Cosine similarity', url: W('Cosine_similarity') },
  },
  {
    id: 'e-ann', type: 'myth', isMyth: true, hook: 'Vector databases always return the exact nearest neighbours.',
    body: 'Myth. Most use approximate nearest neighbour (ANN) indexes like HNSW or IVF. They trade a little accuracy for huge speed gains, and you tune that trade-off with index settings.',
    ref: { label: 'Nearest neighbor search', url: W('Nearest_neighbor_search') },
  },
  {
    id: 'e-hnsw', type: 'how', hook: 'How an HNSW index searches millions of vectors fast',
    steps: ['Start in a sparse top layer with long links', 'Hop greedily to whichever neighbour is closer', 'Drop to denser layers and repeat for precision'],
    body: 'HNSW builds a layered graph: top layers jump far, lower layers refine locally. A search touches only a small fraction of points, which is why it scales to millions of vectors.',
    ref: { label: 'HNSW (paper)', url: ARXIV('1603.09320') },
  },
  {
    id: 'e-rag', type: 'how', hook: 'How RAG makes AI answer from your own data',
    steps: ['Search your documents for passages matching the question', 'Paste the best passages into the prompt', 'The model answers using those passages'],
    body: 'RAG = retrieval-augmented generation. It lets a model answer about private or fresh information without retraining, and makes it easy to show sources.',
    ref: { label: 'Retrieval-Augmented Generation (paper)', url: ARXIV('2005.11401') },
  },
  {
    id: 'e-chunk', type: 'guess', hook: 'Why split documents into chunks before embedding them for RAG?',
    options: ['Embeddings cannot store numbers', 'Focused passages match questions better and fit in the prompt', 'It makes the documents encrypted'], answer: 1,
    body: 'One embedding for a 50-page PDF blurs every topic together. Chunks of a few paragraphs each have a clear meaning, so search finds the exact part that answers the question, and only that part goes into the prompt.',
    ref: { label: 'Search: RAG chunking strategies', url: 'https://www.google.com/search?q=RAG+chunking+strategies' },
  },
  {
    id: 'e-hybrid', type: 'fact', big: 'BM25+', hook: 'The best search often mixes keywords and vectors.',
    body: 'Vector search finds meaning but can miss exact terms like product codes or names. Keyword search (BM25) catches those. Hybrid search combines both scores, and is a common default for RAG.',
    ref: { label: 'Okapi BM25', url: W('Okapi_BM25') },
  },
  {
    id: 'e-rerank', type: 'guess', hook: 'In a RAG pipeline, what does a re-ranker do?',
    options: ['Stores the embeddings', 'Re-scores the top results more carefully for relevance', 'Translates the question'], answer: 1,
    body: 'Fast search returns, say, 50 candidates. A slower, more accurate model (often a cross-encoder that reads question and passage together) re-orders them, so the best few go into the prompt.',
    ref: { label: 'Search: cross-encoder re-ranking', url: 'https://www.google.com/search?q=cross-encoder+reranking+RAG' },
  },
  {
    id: 'e-longctx', type: 'myth', isMyth: true, hook: 'A huge context window makes retrieval unnecessary.',
    body: 'Myth. Stuffing everything into the prompt costs more, is slower, and models can miss facts buried in very long inputs. Retrieval picks the relevant parts and handles data that changes often.',
    ref: { label: 'Lost in the Middle (paper)', url: ARXIV('2307.03172') },
  },

  /* ---------- agents, tools, MCP ---------- */
  {
    id: 'e-agent', type: 'how', hook: 'How an AI agent gets a job done',
    steps: ['Reason: decide the next step', 'Act: call a tool (search, code, calendar)', 'Observe the result, repeat until done'],
    body: 'This reason → act → observe loop is the core of most agents. Better tool descriptions, clear stopping rules and checks on each result make agents more reliable.',
    ref: { label: 'ReAct (paper)', url: ARXIV('2210.03629') },
  },
  {
    id: 'e-toolexec', type: 'guess', hook: 'When a model "uses a tool", who actually runs it?',
    options: ['The model runs the code inside itself', 'Your application runs it and sends the result back', 'The user has to run it by hand'], answer: 1,
    body: 'The model only outputs a request: which tool, with which arguments. Your code (or an MCP server) executes it and returns the result as a new message. This is where permissions and safety checks belong.',
    ref: { label: 'Building effective agents (Anthropic)', url: 'https://www.anthropic.com/research/building-effective-agents' },
  },
  {
    id: 'e-manytools', type: 'myth', isMyth: true, hook: 'An agent works best when you give it every tool you have.',
    body: 'Myth. Too many similar tools confuse the model and waste context. A small set of clearly named, task-shaped tools with good descriptions usually works better.',
    ref: { label: 'Building effective agents (Anthropic)', url: 'https://www.anthropic.com/research/building-effective-agents' },
  },
  {
    id: 'e-mcp', type: 'fact', big: 'USB-C', hook: 'MCP is like USB-C for AI tools.',
    body: 'Before MCP, every AI app needed custom code for every tool. With one open standard, any MCP server (GitHub, a database, your wardrobe app) works with any MCP client, like Claude.',
    ref: { label: 'Model Context Protocol', url: 'https://modelcontextprotocol.io' },
  },
  {
    id: 'e-jsonrpc', type: 'guess', hook: 'What message format does MCP use under the hood?',
    options: ['GraphQL', 'JSON-RPC 2.0', 'XML over SOAP'], answer: 1,
    body: 'MCP messages are small JSON-RPC 2.0 objects, like tools/list and tools/call. They travel over stdio for local servers or Streamable HTTP for remote ones. SDKs hide these details.',
    ref: { label: 'Model Context Protocol specification', url: 'https://modelcontextprotocol.io' },
  },
  {
    id: 'e-injection', type: 'fact', big: '⚠', hook: 'A web page can hijack your agent with hidden instructions.',
    body: 'This is prompt injection: text inside data the agent reads (a page, an email, a file) tries to give it new orders. Defenses: treat tool output as data, limit permissions, and confirm risky actions with a human.',
    ref: { label: 'Prompt injection', url: W('Prompt_injection') },
  },

  /* ---------- evals ---------- */
  {
    id: 'e-judge', type: 'myth', isMyth: true, hook: 'Using an LLM as the judge always gives fair scores.',
    body: 'Myth. LLM judges show biases, such as favouring the first answer shown or longer answers. Check a sample against human ratings and swap answer order to reduce position bias.',
    ref: { label: 'Judging LLM-as-a-Judge (paper)', url: ARXIV('2306.05685') },
  },
  {
    id: 'e-evalloop', type: 'how', hook: 'How to know if a prompt change really helped',
    steps: ['Collect real test cases, including hard ones', 'Write clear pass/fail rules for each', 'Run old and new versions on the same set'],
    body: 'One good-looking example proves little. A fixed set of cases scored the same way shows whether a change improves things overall, and catches regressions you would not notice by hand.',
    ref: { label: 'Search: LLM evals best practices', url: 'https://www.google.com/search?q=LLM+evaluation+best+practices' },
  },

  /* ---------- hardware and history ---------- */
  {
    id: 'e-gpu', type: 'guess', hook: 'Why are GPUs so good for deep learning?',
    options: ['They have more memory than any CPU', 'Thousands of cores do the same matrix math in parallel', 'They are cheaper to buy'], answer: 1,
    body: 'Neural networks are mostly huge matrix multiplications, and each output number can be computed independently. GPUs, built for graphics, run thousands of these calculations at once.',
    ref: { label: 'Graphics processing unit', url: W('Graphics_processing_unit') },
  },
  {
    id: 'e-alexnet', type: 'fact', big: '2012', hook: 'One image contest started the deep learning boom.',
    body: 'AlexNet, a deep convolutional network trained on GPUs, won the ImageNet challenge by a huge margin. It convinced the field that deep networks plus big data plus GPUs could beat hand-crafted features.',
    ref: { label: 'AlexNet', url: W('AlexNet') },
  },
  {
    id: 'e-backprop', type: 'fact', big: '1986', hook: 'The core training trick is older than most engineers.',
    body: 'Backpropagation was popularized in 1986 by Rumelhart, Hinton and Williams. It uses the chain rule to compute how much each weight contributed to the error, and it still trains almost every network today.',
    ref: { label: 'Backpropagation', url: W('Backpropagation') },
  },
  {
    id: 'e-samuel', type: 'guess', hook: 'Who popularized the term "machine learning" in 1959?',
    options: ['Alan Turing', 'Arthur Samuel', 'Geoffrey Hinton'], answer: 1,
    body: 'Arthur Samuel, an IBM researcher, built a checkers program that improved by playing itself. He described machine learning as giving computers the ability to learn without being explicitly programmed.',
    ref: { label: 'Arthur Samuel', url: W('Arthur_Samuel_(computer_scientist)') },
  },
  {
    id: 'e-io-price', type: 'guess', hook: 'For most AI APIs, which costs more per token?',
    options: ['Reading your prompt (input)', 'Writing the answer (output)', 'They always cost the same'], answer: 1,
    body: 'Output tokens cost more because each one needs its own step through the model, while input tokens are processed together. For example, Claude Haiku 5.5 lists $0.10 per million input tokens and $0.50 per million output.',
    ref: { label: 'Claude pricing', url: 'https://www.anthropic.com/pricing' },
  },
  {
    id: 'e-pixels', type: 'how', hook: 'How a photo becomes something AI can work with',
    steps: ['The photo is split into tiny squares (pixels)', 'Each pixel becomes 3 numbers: red, green, blue', 'The model finds patterns in those numbers'],
    body: 'A computer never "sees" a shirt, only numbers. Early layers of a vision model detect edges and colours; deeper layers combine them into shapes, textures and objects.',
    ref: { label: 'Convolutional neural network', url: W('Convolutional_neural_network') },
  },
  {
    id: 'e-small', type: 'myth', isMyth: true, hook: 'You need a giant GPU to run any AI model.',
    body: 'Myth. Small open models, especially quantized ones, run on a normal laptop and some on phones. The largest frontier models still need data-center hardware.',
    ref: { label: 'Search: run LLM locally', url: 'https://www.google.com/search?q=run+open+LLM+locally+laptop' },
  },
]

export const ROUND = 10

/**
 * Pick the next round: the robot's new questions first, then the hand-checked bank.
 * Anything already seen on this phone is skipped, so cards never repeat.
 */
export function nextBites(fresh: Bite[] | undefined, date: string, seen: Set<string>, count = ROUND): Bite[] {
  const day = Math.floor(new Date(`${date}T12:00:00Z`).getTime() / 86400000)
  const pick = (fresh ?? []).filter((b) => !seen.has(b.id)).slice(0, count)
  const start = (day * 7) % EVERGREEN.length
  const rotated = [...EVERGREEN.slice(start), ...EVERGREEN.slice(0, start)]
  for (const b of rotated) {
    if (pick.length >= count) break
    if (!seen.has(b.id) && !pick.some((p) => p.id === b.id)) pick.push(b)
  }
  const firstGuess = pick.findIndex((b) => b.type === 'guess')
  if (firstGuess > 0) pick.unshift(...pick.splice(firstGuess, 1))
  return pick
}

/** How many questions are still unseen (robot + bank). */
export function unseenCount(fresh: Bite[] | undefined, seen: Set<string>) {
  return (fresh ?? []).filter((b) => !seen.has(b.id)).length + EVERGREEN.filter((b) => !seen.has(b.id)).length
}
