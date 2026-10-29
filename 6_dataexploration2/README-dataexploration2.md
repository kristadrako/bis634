Data exploration 1

Part 1 – In-Class Studio Exercise, High-Dimensional Data Exploration


<img src="p1plots.png" width="1000">

Class discussion: 

In your PCA plots, do Alzheimer’s and Cancer papers separate cleanly, or is there a blurred boundary? What underlying biological or clinical mechanisms might account for papers that fall in overlapping regions?


The papers show clear separation along PC0, with a blurred boundary. Alzheimer’s papers tend toward negative PC0 values, while Cancer papers tend toward positive values. But, the PC1–PC2 plot shows substantial overlap, suggesting these components capture variation shared across the two groups.

Possible explanations include shared research on subtopics, or similar methods such as sequencing and drug screening. The overlapping papers’ titles and abstracts would need to be inspected to confirm any of these hypotheses.


After calculating PCA, what percentage of the total variance is explained by your first three principal components combined? What does this ratio reveal about the dimensionality of semantic information in research literature?

16.6% + 6.8% + 4.5% = 27.9

The first three components capture 27.9% of total embedding variance, leaving 72.1% outside that projection. This suggests that the embeddings contain variation distributed across many dimensions. Three components reveal broad topic differences but can't capture all the relationships among papers. Also, variance explained is not the same as the percentage of semantic meaning preserved.


Transformer embeddings are typically designed to be compared using Cosine similarity (angle between vectors). However, standard PCA maximizes Euclidean variance (distance between points). How might this metric mismatch influence the geometric clustering you see in a linear projection?

Cosine similarity compares vector directions, while Euclidean distance depends on both direction and magnitude. If embedding lengths vary, PCA can emphasize magnitude differences that cosine similarity ignores. This could stretch groups, change apparent separation, or make some papers appear unusually distant. Reducing the data to three dimensions also discards information and can alter apparent neighborhoods, as expected. 

Normalizing each embedding to unit length before PCA could provide a useful comparison, but the resulting PCA projection still does not preserve all angular relationships.


Part 2 – Part 2: Portfolio Assignment — End-to-End Ingestion & Embedding Pipeline


<img src="pca_2025_combined.png" width="1000">

Why might we want to separate this pipeline into 3 steps instead of have it run as one script? Are there any downsides?

Separating retrieval, embedding generation, and plotting lets me change one step without repeating everything. Saving the papers also keeps the dataset consistent if PubMed later changes. The downside is keeping the files connected as using older embeddings with updated metadata could produce misleading results even if the code runs successfully.


To what extent do your results qualitatively match what you found from the 2023 data used for the in-class portion of the exercise? Discuss.

The 2025 results broadly match the 2023 plots since both show Alzheimer’s and cancer papers separating mainly along PC0, with substantial overlap in PC1 versus PC2. I also tried a different sampling approach to see how it worked. Rather than keeping a "both" category, I retrieved Alzheimer’s papers first and excluded those PMIDs from the cancer selection to get 2,000 unique papers. Shared papers therefore remained in the Alzheimer’s group, which limits direct comparison of the boundaries, but the broad pattern is still similar. Any differences therefore can't be attributed to publication year alone.


PCA relies on orthogonal linear combinations to maximize variance. What structural information about document semantics might be lost when projecting a 768-dimensional non-linear transformer space down to 2 or 3 linear components?

The directions with the greatest variation are not necessarily always the most meaningful. Differences between mechanisms or relationships spread across several dimensions may disappear in the projection. Two papers that look close together could therefore be quite different in the original space since the plot provides a simplified view of their relationships.


In your PCA plots, do Alzheimer’s and Cancer papers separate cleanly, or is there a blurred boundary? What underlying biological or clinical mechanisms might account for papers that fall in overlapping regions?

The papers separate fairly clearly along PC0, but the boundary is blurred and PC1 versus PC2 shows overlap. Shared processes could bring papers from different disease areas together. Similar research methods could also contribute, as discussed above.


How might incomplete abstracts, non-standardized section titles in structured abstracts, or heavy biomedical jargon/acronyms distort the position of a paper within the embedding space?

Incomplete abstracts could leave out findings that distinguish a paper, while the token limit could remove later sections. Different headings still enter the model even when parsing succeeds, and acronyms could have different meanings across specialties. A paper’s position might then be affected by its wording or missing text rather than its scientific content.


When transitioning this pipeline from 2,000 papers to 2,000,000 papers, where does the primary performance bottleneck shift (e.g., RAM overhead, GPU/MPS throughput, or disk I/O in shelve)? How would you redesign the storage layer for scale?

Retrieving 2,000 papers took about 32 seconds, while generating and saving embeddings took 93 seconds on MPS. At two million papers, this step could remain slow, while loading all the vectors could use too much memory. I would replace shelve with storage that lets me read and write batches without loading everything at once. I would probably do more testing to see whether computation, memory, or disk access tend to cause the biggest delays.