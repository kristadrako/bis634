1. In your PCA plots, do Alzheimer’s and Cancer papers separate cleanly, or is there a blurred boundary? What underlying biological or clinical mechanisms might account for papers that fall in overlapping regions?


The papers show clear separation along PC0, with a blurred boundary. Alzheimer’s papers tend toward negative PC0 values, while Cancer papers tend toward positive values. In contrast, the PC1–PC2 plot shows substantial overlap, suggesting these components capture variation shared across the two groups.
Possible explanations include shared research on aging, inflammation, cell death, and gene regulation, or similar methods such as sequencing and drug screening. For example, experimental research has implicated p53 regulation in Alzheimer’s pathology, providing a potential connection to cancer-related research. These are plausible explanations; the overlapping papers’ titles and abstracts would need to be inspected to confirm them. Cell Death & Differentiation



2. After calculating PCA, what percentage of the total variance is explained by your first three principal components combined? What does this ratio reveal about the dimensionality of semantic information in research literature?

16.6% + 6.8% + 4.5% = 27.9

The first three components capture approximately 27.9% of total embedding variance, leaving approximately 72.1% outside that projection. This suggests that the embeddings contain variation distributed across many dimensions. Three components reveal broad topic differences but cannot capture all the relationships among papers, and variance explained is not the same as the percentage of semantic meaning preserved.



4. Transformer embeddings are typically designed to be compared using Cosine similarity (angle between vectors). However, standard PCA maximizes Euclidean variance (distance between points). How might this metric mismatch influence the geometric clustering you see in a linear projection?

Cosine similarity compares vector directions, while Euclidean distance depends on both direction and magnitude. If embedding lengths vary, PCA can emphasize magnitude differences that cosine similarity ignores. This may stretch groups, change apparent separation, or make some papers appear unusually distant. Reducing the data to three dimensions also discards information and can alter apparent neighborhoods.
Normalizing each embedding to unit length before PCA provides a useful comparison because squared Euclidean distance between unit vectors equals \(2(1-\text{cosine similarity})\). However, the resulting PCA projection still does not preserve all angular relationships.
One qualification specific to this dataset: the original SPECTER model was trained using an L2-distance triplet loss, so the assignment’s assumption that the embeddings were designed primarily for cosine similarity does not fully apply here