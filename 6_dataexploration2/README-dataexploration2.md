# Studio Exercise 6 – Data Exploration 2

## Part 1 – High-Dimensional Data Exploration

<img src="p1plot.png" width="1000">

### Do Alzheimer’s and Cancer papers separate cleanly, and what might explain overlapping regions?

The papers show clear separation along PC0, with a blurred boundary. Alzheimer’s papers tend toward negative PC0 values, while Cancer papers tend toward positive values. But, the PC1–PC2 plot shows substantial overlap, suggesting these components capture variation shared across the two groups.

Possible explanations include shared research on subtopics, or similar methods such as sequencing and drug screening. The overlapping papers’ titles and abstracts would need to be inspected to confirm any of these hypotheses.

### How much variance do the first three components explain, and what does this reveal?

The first three components explain 16.62%, 6.79%, and 4.53% of total variance, with a combined value of 27.95% calculated before rounding. This leaves about 72.05% outside the projection, suggesting that embedding variation is distributed across many dimensions. Three components reveal broad topic differences but cannot capture all the relationships among papers. Variance explained is also not the same as the percentage of semantic meaning preserved.

### How might the difference between cosine similarity and PCA influence the plots?

Cosine similarity compares vector directions, while Euclidean distance depends on both direction and magnitude. If embedding lengths vary, PCA can emphasize magnitude differences that cosine similarity ignores. This could stretch groups, change apparent separation, or make some papers appear unusually distant. Reducing the data to three dimensions also discards information and can alter apparent neighborhoods, as expected.

Normalizing each embedding to unit length before PCA could provide a useful comparison, but the resulting PCA projection still does not preserve all angular relationships.

### Did you identify any outliers?

I identified the five papers farthest from the center of the three-component PCA projection. All five were labeled Cancer, with distances ranging from 12.43 to 12.83. The farthest was PMID 37971746, “Partial Thyroidectomy With Incidental Metastatic Lymph Nodes.” Another was PMID 37974853, “Histopathological Pattern of Head and Neck Recurrent BCC After Previous Cryotherapy.” Their titles suggest specific clinical topics involving surgery, pathology, and treatment, which could help explain their positions. However, distance from the overall center may also reflect separation between the two disease groups. These are candidates for further inspection rather than confirmed outliers within the Cancer group or the original 768-dimensional space.

## Part 2 – End-to-End Ingestion and Embedding Pipeline

<img src="p2plot.png" width="1000">

The 2025 dataset contains 2,000 unique papers, with 1,000 assigned to each group. The first three principal components explain 29.42% of total embedding variance, compared with 27.95% for the supplied 2023 dataset.

### Why separate the pipeline into three steps, and are there any downsides?

Separating retrieval, embedding generation, and plotting lets me change one step without repeating everything. Saving the papers also keeps the dataset consistent if PubMed later changes. The downside is keeping the files connected as using older embeddings with updated metadata could produce misleading results even if the code runs successfully.

### How do the 2025 results compare with the 2023 results?

The 2025 results broadly match the 2023 plots since both show Alzheimer’s and cancer papers separating mainly along PC0, with substantial overlap in PC1 versus PC2. I also tried a different sampling approach to see how it worked. Rather than keeping a "both" category, I retrieved Alzheimer’s papers first and excluded those PMIDs from the cancer selection to get 2,000 unique papers. Shared papers therefore remained in the Alzheimer’s group, which limits direct comparison of the boundaries, but the broad pattern is still similar. Any differences therefore can't be attributed to publication year alone.

### What structural information might PCA lose?

The directions with the greatest variation are not necessarily always the most meaningful. Differences between mechanisms or relationships spread across several dimensions may disappear in the projection. Two papers that look close together could therefore be quite different in the original space since the plot provides a simplified view of their relationships.

### Do the groups separate cleanly, and what might explain overlapping regions?

The papers separate fairly clearly along PC0, but the boundary is blurred and PC1 versus PC2 shows overlap. Shared processes such as inflammation, immune signaling, and cell death could bring papers from different disease areas together, although inspecting the overlapping papers would be needed to confirm this.

### How might incomplete abstracts, section titles, or jargon affect the embeddings?

Incomplete abstracts could leave out findings that distinguish a paper, while the token limit could remove later sections. Different headings still enter the model even when parsing succeeds, and acronyms could have different meanings across specialties. A paper’s position might then be affected by its wording or missing text rather than its scientific content.

### What would become the bottleneck at two million papers, and how would storage change?

At that scale, I would expect pressure on both model throughput and RAM, with the main bottleneck depending on the hardware and retrieval strategy. I would store embeddings in a memory-mapped NumPy array or a chunked format such as HDF5, with a separate PMID-to-row index. This would allow batch access, and incremental PCA would avoid loading every vector into memory at once. I would measure retrieval, inference, and disk-write times separately to determine which step needs the most improvement.