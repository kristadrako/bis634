Big Data: 
Approximate Membership, Reconstruction Risks, and Trade-offs in Health Data Structures

Objective


Analyze the behavior, performance trade-offs, and data privacy implications of probabilistic data structures. You will evaluate a provided Bloom filter implementation to explore how membership queries can enable spell-checking while inadvertently exposing sensitive underlying vocabulary (data leakage). You will also explore how edit distance scaling impacts precision and compare cryptographic vs. non-cryptographic hash efficiency.

Background


A Bloom filter is a space-efficient, probabilistic data structure used to test set membership. It guarantees zero false negatives (if an item was inserted, the filter will always return True), but allows for false positives (it may return True for an item that was never inserted).

In health informatics, space-efficient structures are critical for handling massive datasets—such as indexing k-mers in genomic sequences or checking medical terminology on resource-constrained devices. However, because Bloom filters store data in a lossy bit vector rather than plain text, developers often treat them as one-way transform mechanisms.

This exercise demonstrates two core principles:

Trade-offs in Probabilistic Data Structures: Balancing bit vector size (m), number of hash functions (k), false-positive rates, and suggestion quality.

Reconstruction & Data Leakage: Demonstrating that even without storing explicit text records, a membership query mechanism can be systematically brute-forced to reconstruct dictionary contents or identify typos.


By the way, since we're taking someone else's dataset, it would probably be a good idea to look at the list and see how you feel about it. You might even want to discuss its appropriateness in your readme. Nonetheless, please use that list.

<span style="color:#EA7D70">
This particular dataset also contains names, numbers, and hyphenated entries, so it is not necessarily a good model of what people likely mean when they make a typo. 
</span>






Part 1: Algorithmic Mechanics & Data Reconstruction Leakage
Write a function suggest_corrections(typed_word: str, bloom_filter: BloomFilter) -> list[str] that generates all valid single-character substitutions for a target word and filters them using the BloomFilter.

Reconstruction Analysis (README.md submission): 

Inspect the supplied code. Notice that the bit vector stores no raw text, ASCII values, or string pointers. Explain in 1–2 paragraphs how generating candidate mutations and querying a probabilistic bit array constitutes a form of data leakage—allowing an adversary to reconstruct protected vocabulary without direct read access to a database.

<span style="color:#EA7D70">
The Bloom filter does not store the words themselves–it only stores which positions in the bit array were marked when the words were added. Still, querying it can tell us something about the original vocabulary. When I tried one-letter changes to “floeer,” the filter returned “flower” and “floter” as possible matches, so I know that these words were probably in the list without seeing the list inside the filter. 
</span>

<span style="color:#EA7D70">
The same approach could be used more systematically: someone could generate a large set of possible words and check each one against a filter built from a protected vocabulary. A positive result would not prove that a word was present, but enough queries could return many likely entries. The leak comes from what the filter reveals in response to questions, even though its bit array contains no readable text.
</span>


Execution Test: Load words.txt into a Bloom filter of size 10**7 bits (~1.25 MB). Verify your correction logic using the word "floeer"; 

Example results:

First hash function: ['bloeer', 'qloeer', 'fyoeer', 'flofer', 'floter', 'flower', 'floeqr', 'floees']
First and second hash functions: ['fyoeer', 'floter', 'flower']
All three hash functions: ['floter', 'flower']
In this case, "floter" is a valid suggestion (Middle English word), and "flower" is the correct one.

Document in your README.md how increasing the hash count reduces false positives (e.g., filtering out pseudo-matches like "bloeer" vs. genuine words like "flower" or "floter").

<img src="hashes.png" alt="hashes" width="600">


<span style="color:#EA7D70">
When I used one hash function, the filter suggested a false positive, which passed because its hash landed on a bit that another word had already marked. With more hash functions, a word had to match more marked bits, so accidental matches became less likely.  More hashes improve the suggestion list, but cannot definitively say which of the two real words I meant.
</span>


Part 2: Empirical Evaluation & Plotting
Using the provided dataset typos.jsonDownload typos.json (containing pairs of [typed_word, correct_word] where ~50% contain single-character typos):

Parametric Plotting: Plot Misidentified Percent vs. Filter Size (bits) and Good Suggestion Percent vs. Filter Size (bits) as a function of Bloom filter size for k=1, k=2, and k=3 hash functions.

<img src="graph.png" alt="graph" width="800">



Part 3: Deep Dive & Critical Analysis (README.md Written Analysis)
Answer the following prompts in your project README.md (to be completed outside of class):

Filter Capacity Threshold: Based on your empirical plots, approximately how many bits are necessary to achieve an 85% Good Suggestion Rate for each combination of 1, 2, or 3 hash functions?


<span style="color:#EA7D70">
1 has function - in my plot, 1 hash was unable to reach an 85% good suggestion rate.
2 hash functions - about 3 x 10^7 bits
3 hash functions - about 10^7 bits
Given more time, I would run this trial with other Bloom filter bit counts. When doing this, however, my code was taking so long to run that it seemed better to just do a few to get a decent estimate. 
</span>




Combinatorial Explosion & Mutation Spaces (Edit Distance vs. K-mers):

Single-character substitution generates a relatively small search space (26×L candidates). What happens to the candidate search space if you expand your lookup function to handle edit distance 2 (substitutions, insertions, deletions, transpositions)?

<span style="color:#EA7D70">
Expanding the function to edit distance 2 would increase the number of candidates because each one-edit candidate could be edited again. The search space would grow quadratically with word length, so the lookup would probably be much slower. It could find corrections that the original function misses, but testing more candidates would also create more opportunities for false positives and longer suggestion lists. Finding the correct word could become easier but it might give more suggestions to get there. 
</span>



How would this combinatorial explosion impact the Good Suggestion Rate and false positive overhead? Connect this observation to bioinformatics applications such as matching sequence reads or k-mers with sequencing errors.

<span style="color:#EA7D70">
Edit distance 2 could help find the correct word when one isn't enough, but it would also produce many more candidates. This would lower the Good Suggestion Rate because a successful case requires both finding the correct word and returning no more than three suggestions. 
</span>



Cryptographic vs. Non-Cryptographic Hash Efficiency:

The provided starter code uses cryptographic hash functions (SHA-256, BLAKE2b, SHA3-256). Why are cryptographic hashes computationally inefficient for large-scale bit-array operations?


<span style="color:#EA7D70">
Cryptographic hashes are meant to resist attacks, so more computation is required than just assigning each word to a bit array position. The extra security measures do not prevent false positives or leakage in the case of Bloom filters so it just slows it down. The starter code also calculates all 3 hashes each time, even when we select only 1, which takes much longer. 
</span>



Contrast cryptographic hash properties (e.g., pre-image resistance, collision resistance) with non-cryptographic alternatives (e.g., MurmurHash3, xxHash, fnv1a). Does a Bloom filter gain any structural or security advantages from using cryptographic hashes? Why or why not?

<span style="color:#EA7D70">
Cryptographic hashes are designed to that recovering an input via its hash is difficult. Similarly, they also make it hard to find two different inputs with the same hash. Non-cryptographic hashes instead prioritize speed and spreading inputs across hash values, so they are not as protective against attacks. A Bloom filter gains no structural advantage since the Bloom filter still reduces each hash to a position in the bit array. Different words can land in the same position, so false positives are still a posibility. It also doesn't hide its contents in the sense that someone can just ask the filter if a word is present or not without having to reverse the hash. In this case, cryptographic hashes just add extra computational work for no good reason. 
</span>




