export interface Level {
  n: number
  title: string
  simple: string
  piece: string
  topics: string[]
  open: boolean
}

/** The path. Each level adds one real piece to the wardrobe app. */
export const LEVELS: Level[] = [
  { n: 1, title: 'How AI sees photos', simple: 'A photo is just numbers. AI finds patterns in them.', piece: 'Find the main colors of any clothing photo', topics: ['Pixels', 'RGB', 'k-means'], open: true },
  { n: 2, title: 'Cut out the clothes', simple: 'Separate the shirt from the background.', piece: 'Photo → clean cutout of one garment', topics: ['Segmentation', 'SAM 2', 'rembg'], open: false },
  { n: 3, title: 'Turn things into numbers', simple: 'Embeddings: a "fingerprint" that captures meaning.', piece: 'Every item gets a fingerprint', topics: ['Embeddings', 'CLIP', 'Similarity'], open: false },
  { n: 4, title: 'A database that searches by meaning', simple: 'Vector databases find "things like this".', piece: 'Your closet, searchable', topics: ['Vector DB', 'HNSW', 'pgvector'], open: false },
  { n: 5, title: 'Design the database', simple: 'Tables for users, clothes, outfits and wear history.', piece: 'The app\'s real database', topics: ['Postgres', 'Schema design', 'Indexes'], open: false },
  { n: 6, title: 'Do these go together?', simple: 'Teach a model which items match.', piece: 'Shirt + jeans match score', topics: ['Compatibility', 'Siamese nets', 'Polyvore'], open: false },
  { n: 7, title: 'RAG: look it up, then answer', simple: 'AI answers using your own data.', piece: 'Suggestions from your own closet', topics: ['RAG', 'Retrieval', 'Prompts'], open: false },
  { n: 8, title: 'Agents with LangGraph', simple: 'AI that plans steps: weather → mood → outfit.', piece: 'The stylist agent', topics: ['LangChain', 'LangGraph', 'Tools'], open: false },
  { n: 9, title: 'Build an MCP server', simple: 'REST APIs, MCP, and how they connect. With real code.', piece: 'wardrobe-mcp: Claude can search your closet', topics: ['REST', 'MCP', 'Python SDK'], open: true },
  { n: 10, title: 'Ship the app', simple: 'Phone app for you and your friends.', piece: 'The wardrobe app, live', topics: ['Evals', 'Feedback loops', 'Expo'], open: false },
]

export const MEME = {
  top: 'You: "This shirt is navy blue."',
  bottom: 'The computer: [[ 20, 33, 92 ], [ 21, 34, 95 ], [ 19, 32, 90 ] … 2,073,600 more ]',
  caption: 'Same shirt. Different language.',
}

export const MEANING = [
  {
    title: 'A photo is a grid of tiny squares',
    text: 'Zoom into any photo and you see small squares called pixels. A phone photo has millions of them.',
  },
  {
    title: 'Each square is three numbers',
    text: 'Every pixel has a Red, Green and Blue amount, each from 0 to 255. Navy is about (20, 33, 92): little red, little green, more blue. This is called RGB.',
  },
  {
    title: 'AI looks for patterns in the numbers',
    text: 'The computer never "sees" a shirt. It finds patterns in numbers: groups of similar colors, edges, shapes. Our first pattern trick is k-means: put all pixels into a few color teams. The biggest teams are the main colors of the clothes.',
  },
]

export const KMEANS_STEPS = [
  'Pick 5 random pixels. Each one is the "captain" of a color team.',
  'Every pixel joins the team whose captain looks most like it.',
  'Move each captain to the average color of its team.',
  'Repeat steps 2–3 until the captains stop moving.',
  'The biggest teams are the main colors.',
]

export interface QuizItem {
  q: string
  a: boolean
  why: string
}

export const QUIZ: QuizItem[] = [
  { q: 'A computer sees a photo as a grid of numbers.', a: true, why: 'Yes. Every pixel is stored as numbers (Red, Green, Blue).' },
  { q: 'Pure white in RGB is (0, 0, 0).', a: false, why: 'No. (0, 0, 0) is black. White is (255, 255, 255): all colors fully on.' },
  { q: 'k-means needs someone to label the colors first.', a: false, why: 'No. k-means is "unsupervised": it groups pixels by itself, without labels.' },
  { q: 'In k-means, "k" is the number of groups you ask for.', a: true, why: 'Yes. k = 5 means "find 5 color teams".' },
  { q: 'The background color can sneak into the main colors.', a: true, why: 'Yes. That is why Level 2 cuts out the garment first.' },
]

export const CODE = `# main_colors.py: find the main colors of a clothing photo
# Install once:  pip install pillow scikit-learn numpy
from PIL import Image
import numpy as np
from sklearn.cluster import KMeans

def main_colors(path, k=5):
    img = Image.open(path).convert("RGB").resize((120, 120))  # smaller = faster
    pixels = np.array(img).reshape(-1, 3)                     # list of (R, G, B)
    model = KMeans(n_clusters=k, n_init=10).fit(pixels)       # make k color teams
    counts = np.bincount(model.labels_)                       # team sizes
    order = counts.argsort()[::-1]                            # biggest first
    for i in order:
        r, g, b = model.cluster_centers_[i].astype(int)
        share = counts[i] / len(pixels) * 100
        print(f"#{r:02x}{g:02x}{b:02x}  {share:4.1f}%")

main_colors("my_shirt.jpg")`

export const TASK_STEPS = [
  'Take a photo of one T-shirt on your bed.',
  'Save the code above as main_colors.py, next to the photo.',
  'Run: python3 main_colors.py',
  'Compare the colors with the demo above. Is the bed color in the list?',
]

export interface Term {
  word: string
  meaning: string
  example: string
  level: number
}

export const GLOSSARY: Term[] = [
  { word: 'Pixel', meaning: 'One tiny square of color in a picture.', example: 'A 12MP phone photo has about 12 million pixels.', level: 1 },
  { word: 'RGB', meaning: 'Red, Green, Blue: three numbers (0–255) that make any color.', example: 'Navy ≈ (20, 33, 92).', level: 1 },
  { word: 'k-means', meaning: 'A way to split things into k groups by how similar they are.', example: 'Group shirt pixels into 5 color teams.', level: 1 },
  { word: 'Unsupervised learning', meaning: 'Learning patterns without labels or answers.', example: 'k-means finds color groups on its own.', level: 1 },
  { word: 'Cluster', meaning: 'A group of similar items.', example: 'All the "blue-ish" pixels.', level: 1 },
  { word: 'Segmentation', meaning: 'Marking which pixels belong to which object.', example: 'Shirt pixels vs. bed pixels.', level: 2 },
  { word: 'Embedding', meaning: 'A list of numbers that captures what something means.', example: 'Similar jackets get similar numbers.', level: 3 },
  { word: 'Vector database', meaning: 'A database that finds items with similar embeddings.', example: '"Show me shirts like this one."', level: 4 },
  { word: 'RAG', meaning: 'Look up your own data first, then let AI answer with it.', example: 'Suggest outfits only from your closet.', level: 7 },
  { word: 'Agent', meaning: 'AI that plans and does steps, using tools.', example: 'Check weather → pick outfit → explain why.', level: 8 },
  { word: 'MCP', meaning: 'A standard plug that lets AI use outside tools and data.', example: 'Claude reads your wardrobe through MCP.', level: 9 },
  { word: 'Eval', meaning: 'A test that checks if AI answers are good.', example: 'Did the agent pick a weather-safe outfit?', level: 10 },
]
