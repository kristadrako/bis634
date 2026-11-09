# Studio Exercise 3 – Big Data: Approximate Membership, Reconstruction Risks, and Trade-offs in Health Data Structures

## Background

A Bloom filter is a space-efficient, probabilistic data structure used to test set membership. It guarantees zero false negatives (if an item was inserted, the filter will always return True), but allows for false positives (it may return True for an item that was never inserted).

In health informatics, space-efficient structures are critical for handling massive datasets—such as indexing k-mers in genomic sequences or checking medical terminology on resource-constrained devices. However, because Bloom filters store data in a lossy bit vector rather than plain text, developers often treat them as one-way transform mechanisms.

This particular dataset also contains names, numbers, and hyphenated entries, so it is not necessarily a good model of what people likely mean when they make a typo.

## Part 1 – Algorithmic Mechanics and Data Reconstruction Leakage

### How can querying a Bloom filter reveal protected vocabulary?

The Bloom filter does not store the words themselves–it only stores which positions in the bit array were marked when the words were added. Still, querying it can tell us something about the original vocabulary. When I tried one-letter changes to “floeer,” the filter returned “flower” and “floter” as possible matches, so I know that these words were probably in the list without seeing the list inside the filter.

The same approach could be used more systematically: someone could generate a large set of possible words and check each one against a filter built from a protected vocabulary. A positive result would not prove that a word was present, but enough queries could return many likely entries. The leak comes from what the filter reveals in response to questions, even though its bit array contains no readable text.

### How did increasing the hash count affect suggestions for “floeer”?

<img src="hashes.png" alt="hashes" width="600">

When I used one hash function, the filter suggested a false positive, which passed because its hash landed on a bit that another word had already marked. With more hash functions, a word had to match more marked bits, so accidental matches became less likely. More hashes improve the suggestion list, but cannot definitively say which of the two real words I meant.

## Part 2 – Empirical Evaluation and Plotting

### How did filter size and hash count affect performance?

<img src="graph.png" alt="graph" width="800">

I calculated misidentified percent using all test cases. A case was misidentified if the filter accepted a typo or rejected a correctly spelled word. For good suggestion percent, I used only cases containing a typo as the denominator. A good suggestion required the typo to be detected, the correct word to appear in the suggestions, and no more than three suggestions to be returned. Typos that the filter accepted as valid did not count as successful corrections.

## Part 3 – Deep Dive and Critical Analysis

### How many bits were needed to reach an 85% Good Suggestion Rate?

With one hash function, the Good Suggestion Rate did not reach 85% across the tested sizes. It reached approximately 81% at 100,000,000 bits.

With two hash functions, the smallest tested size exceeding 85% was 30,000,000 bits.

With three hash functions, the smallest tested size exceeding 85% was 10,000,000 bits.

These are approximate thresholds because I tested a limited set of sizes. The actual minimum could fall between the sizes I tested.

Given more time, I would run this trial with other Bloom filter bit counts. When doing this, however, my code was taking so long to run that it seemed better to just do a few to get a decent estimate.

### What happens to the candidate search space at edit distance 2?

Expanding the function to edit distance 2 would increase the number of candidates because each one-edit candidate could be edited again. The search space would grow quadratically with word length, so the lookup would probably be much slower. It could find corrections that the original function misses, but testing more candidates would also create more opportunities for false positives and longer suggestion lists. Finding the correct word could become easier but it might give more suggestions to get there.

### How would this affect the Good Suggestion Rate and false positive overhead?

Edit distance 2 could help find the correct word when one isn't enough, but it would also produce many more candidates. This would lower the Good Suggestion Rate because a successful case requires both finding the correct word and returning no more than three suggestions.

### Why are cryptographic hashes computationally inefficient for large-scale bit-array operations?

Cryptographic hashes are meant to resist attacks, so more computation is required than just assigning each word to a bit array position. The extra security measures do not prevent false positives or leakage in the case of Bloom filters so it just slows it down. The starter code also calculates all 3 hashes each time, even when we select only 1, which takes much longer.

### How do cryptographic and non-cryptographic hashes differ, and what advantages do they provide here?

Cryptographic hashes are designed so that recovering an input via its hash is difficult. Similarly, they also make it hard to find two different inputs with the same hash. Non-cryptographic hashes instead prioritize speed and spreading inputs across hash values, so they are not as protective against attacks. A Bloom filter gains no structural advantage since the Bloom filter still reduces each hash to a position in the bit array. Different words can land in the same position, so false positives are still a possibility. It also doesn't hide its contents in the sense that someone can just ask the filter if a word is present or not without having to reverse the hash. In this case, cryptographic hashes just add extra computational work for no good reason.