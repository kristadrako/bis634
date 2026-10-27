Exercise 1 – PubMed

Metadata assessment for PMID 34807729

The XML contains article identifiers, including the PMID and DOI, along with bibliographic information such as the title, journal, publication dates, authors, etc. It also includes MeSH terms, which are standardized terms describing the article’s topics. Examples include COVID-19, Cytokine Release Syndrome, and Insulin Resistance. Some terms include more specific descriptions, such as immunology or virology, and indicators showing whether they are major topics or not.

Funding information is limited, as the record identifies the article as receiving non-U.S. government research support but does not list specific grants or funding agencies. The abstract appears as one block of text without labeled sections, and he record also includes keywords, chemical names, publication status, and dates associated with its entry into PubMed.

Verifying the extracted abstract

For PMID 34807729, I compared the printed abstract with the abstract section in the XML to check that the text was kept from beginning to end. The validation code also checks that the full text of each abstract section, after standardizing for white space, appears in the extracted output.

Comparing abstract structures

<img src="categories.png" alt="categories" width="800">


PMID 34807729 contains one unlabeled AbstractText element, while PMID 32299786 contains five labeled elements: background, aim, method, results, and conclusion. The function handles both structures by collecting all AbstractText elements in their original order and it includes each section’s label when present and keeps the text on its own when there is no label. Using itertext() also allows it to retain text inside child tags when necessary. This approach retrieves both abstracts without assuming that every record has the same structure.

Data quality and edge-case audit

PMID 41916485 contains article information but no abstract. Code that assumes an abstract is always present could cause an AttributeError when trying to access text from a missing element, so myy extraction function uses findall(), which returns an empty list when no abstract sections are found. The function then returns an empty string instead of crashing. The pipeline checks for empty abstract text, prints a message, and skips the term searches before continuing to the next PMID. This prevents missing text from being reported as an abstract that does not mention either term. This exception handling also allows the pipeline to report request failures or XML parsing errors and continue processing the remaining records.

<img src="results.png" alt="results" width="600">


Exercise 2 - RESTful API

The response from GET /users/{username} includes public_repos, which gives the total number of public repositories, and also created_at, which gives the account creation timestamp. GitHub’s REST API then returns data in JSON format by default.

The user profile does not include the total number of stars across repositories. To calculate this, we request the user’s public repositories through GET and adds their stargazers_count values. Because the results may be split across multiple pages, the code then requests 100 repositories per page and continues to the next page whenever the response includes a next-page link.

In order to check that all repositories were retrieved, we count the repositories it processes and compares that total with public_repos from the profile. Following the next-page links prevents the code from stopping after the first page, and comparing the counts provides an additional check. The counts could still differ if the user changes their repositories while the script is running, but this seems unlikely.

GitHub allows 60 unauthenticated requests per hour per IP address, and the code prints X-RateLimit-Limit and X-RateLimit-Remaining from the responses to show the request limit and how many requests remain. An automated production pipeline should check these values after each response and, if the remaining count reaches zero, it should stop further requests until after the time given by X-RateLimit-Reset. Currently, my code stops and prints the reset timestamp rather than automatically waiting and restarting.

<img src="github.png" alt="github" width="500">
