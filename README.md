# Computational Methods Studio Portfolio 

**Krista Drako | kd875**

Code, results, and written responses for BIS 634: Computational Methods for Informatics.

| Studio exercise | Topics | Summary | Code |
| :--- | :--- | :--- | :--- |
| **[1. Standards](1_standards/readme-standards.md)** | Time-series differencing, grouped aggregation, histogram binning | Compared peak COVID-19 case dates across states and plotted age and weight distributions. | [COVID-19 Case Trends and Peak Dates](1_standards/exercise1.ipynb) · [Population Age and Weight Analysis](1_standards/exercise2.ipynb) |
| **[2. Data Structures and Analysis of Algorithms](2_datastructures/README-datastructures.md)** | Binary search, range queries, prefix sums, sorting algorithms, runtime benchmarking | Queried patient records by age and benchmarked two sorting algorithms across input sizes and orderings. | [Patient Demographics and Efficient Searches](2_datastructures/exercise1_datasearch.ipynb) · [Sorting Algorithm Runtime Benchmarks](2_datastructures/exercise2_alganalysis.ipynb) |
| **[3. Big Data](3_bigdata/README-bigdata.md)** | Bloom filters, hashing, approximate membership queries, edit distance | Tested how Bloom filter size and hash count affected spelling suggestions. | [Bloom Filter Spell Checking and Performance Evaluation](3_bigdata/bigdata.ipynb) |
| **[4. Internet and APIs](4_internetapis/README-internetapis.md)** | REST API requests, XML parsing, keyword search, pagination | Used the PubMed API to search abstracts and the GitHub API to count repository stars. | [PubMed Retrieval and Abstract Parsing](4_internetapis/exercise1_pubmed.ipynb) · [GitHub Profile and Repository Star Analysis](4_internetapis/exercise2_RESTfulAPI.ipynb) |
| **[5. Data Exploration&nbsp;1](5_dataexploration1/README-dataexp1.md)** | Descriptive statistics, frequency tables, missing-data assessment | Checked whether zeros in diabetes data could indicate missing measurements. | [Diabetes Dataset and Missing Measurement Exploration](5_dataexploration1/dataexploration1.ipynb) |
| **[6. Data Exploration&nbsp;2](6_dataexploration2/README-dataexploration2.md)** | Document embeddings, principal component analysis, distance-based outlier detection | Used PCA to map paper embeddings and identify overlap between Alzheimer’s and cancer research. | [2023 Paper Embeddings and PCA Exploration](6_dataexploration2/6_part1.ipynb) · [2025 PubMed Retrieval, SPECTER Embeddings, and PCA](6_dataexploration2/6_part2.ipynb) |
| **[7. Calculus and Iterative Algorithms](7_calculus/README-calculus.md)** | Euler’s method, sensitivity analysis, projected gradient descent | Used Euler’s method to simulate an epidemic and gradient descent to find doses that reduced simulated disease burden. | [SIR Simulation, Sensitivity Analysis, and API-Based Optimization](7_calculus/7_calculus.ipynb) |
| **[8. Dynamic Programming](8_dynamicprogramming/README-dynamic.md)** | Dynamic programming, topological sorting, shortest paths, path counting | Found four equally fast EGFR–MYC signaling paths and identified their shared genes. | [EGFR–MYC Shortest Pathways and Bottleneck Analysis](8_dynamicprogramming/8_dynamic.ipynb) |
| **[9. Parallel Programming](9_parallelprogramming/README-parallel.md)** | Multiprocessing, merge sort, parallel scaling, Amdahl’s law | Benchmarked parallel merge sort against the serial baseline and measured the speedup. | [Parallel Merge Sort](9_parallelprogramming/parallel_sort.py) · [Benchmarks](9_parallelprogramming/benchmark.py) |
| **[10. Flask and Plotly](10_flaskandplotly/README-flaskandplotly.md)** | Interactive choropleth mapping, rolling averages, per-capita normalization, ranking | Used Flask and Plotly to compare county and state COVID-19 case and death trends. | [Flask Dashboard](10_flaskandplotly/app.py) · [Plotly Visualizations](10_flaskandplotly/static/dashboard.js) |
| **[Final Project – When should I fly to avoid delays?](final-project/README.md)** | Data cleaning, bootstrap resampling, sensitivity analysis, probability estimation, Brier scoring | Compared arrival delays by departure time and tested whether time of day predicted late arrivals. | [Flight Delay Analysis](final-project/flight_analysis.ipynb) · [Flask Dashboard and API](final-project/app.py) |

## Tools and APIs

Python · Jupyter Notebook · pandas · NumPy · Matplotlib · Plotly · Flask · JavaScript · scikit-learn · PyTorch · Hugging Face Transformers · NCBI Entrez API · GitHub REST API · Cirium Sky API
