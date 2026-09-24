Exercise 1: Efficiently Searching Patient Data

Objective: Inspect and parse patient records from an XML fileDownload patient records from an XML file, analyze demographic distributions, and construct efficient search strategies to query patient subsets by age and gender.

Background: Health records often arrive in structured markup formats like XML and require efficient in-memory indexing to support fast clinical or research queries. In this exercise, you will focus on conceptual choices: how data structure selection, sorting, and binary search design impact search efficiency, handling duplicate values, and answering range queries.


1a. Parse XML & Analyze Age Distribution

Data File: Access the provided patient dataset (patients.xmlDownload patients.xml).
Load & Parse: Parse the XML file into Python using standard library tools (e.g., xml.etree.ElementTree).

Histogram: Plot a histogram of patient ages. Explore different bin counts rather than accepting defaults, and defend your choice in your readme.md.

<img src="agedistoptions.png" alt="agedistoptions" width="600">

<img src="agedistfinal.png" alt="agedist" width="600">

I tried 10, 20, 40, and 80 bins before picking a final one. 10 and 20 bins were too chunky, as each bar spans several years and hides most of the shape of the data. 80 bins goes too far the other way because each bar is basically 1 year and the chart gets kind of bumpy, without meaning anything. I ended up going with 55 bins for the final chart. It's detailed enough to clearly see the shape (ages are fairly flat from 0-65, then drop off noticeably after that), but it's not so granular that it starts showing noise instead of an actual pattern.


Duplicate Analysis: Determine whether multiple patients share the exact same age. Present code output or evidence for your finding in your readme.md.

<img src="duplicate.png" alt="duplicate" width="600">


I checked all 324,357 ages to see if any occurred more than once, and found zero exact duplicates; every age in the dataset is unique down to ~15 decimal places.

Conceptual Reflection: Discuss how the presence of duplicate age values impacts binary search algorithms (e.g., finding boundaries vs. finding any matching element) and how you addressed this in your logic. 

A normal binary search assumes each value only lives in one spot in the list, and once it finds a match, it just stops. That's fine if all you want to know is whether or not a value exists in a list, but it breaks down a little if a value shows up more than once since a regular binary search could land on any one of them depending on how the comparisons happen to go. It gives you an answer, just not the whole picture. It has no way of telling you there are other matches sitting right next to it.

There's really two different things you could be looking for: finding any match, versus finding the boundaries of an entire group of matches. Any-match search is enough if you just need a yes/no. But if you need to know how many patients are a certain age, or want all of them back, or want to count everyone of a certain age and older, you need the boundaries instead. Everything between those two spots is a match, and everything outside isn't.

For 1e, I used a binary search to find the patient who is exactly 41.5 years old. The left and right sides allow you to calculate the gap between the first and last occurence, or the total number of matches.


1b. Analyze Gender Distribution

Visualization: Plot the distribution of patient genders.
Data Encoding: Document how gender is encoded in the XML dataset, listing all distinct categories found.

There are three values in the data: female (165,293), male (158,992), and unknown (72).


<img src="gendcat.png" alt="gender categories" width="600">


<img src="gender_distribution.png" alt="gend dist" width="600">

1c. Age Sorting & Top-K Retrieval

Sort: Sort the patient dataset by age and store the ordered records in a list.

Oldest Patient: Identify the oldest patient in the dataset.


<img src="oldestpatient.png" alt="oldest patient" width="600">


1d. Algorithmic Trade-offs: Finding the Second-Oldest Patient

Linear Approach: Describe or implement an O(n) strategy to find the second-oldest patient without sorting the entire dataset (since sorting takes O(nlogn)time).

Conceptual Reflection: In your readme.md, discuss the trade-offs: when is it better to perform an O(n) single-pass extraction versus upfront O(nlogn) sorting followed by O(1)lookups?

1e. Binary Search for Specific Target Age

Implementation: Implement a binary search (bisection) algorithm on your sorted age index to locate the patient who is exactly 41.5 years old.

Reflection: Explain how your search algorithm handles target ages that fall between existing data points or match multiple identical entries.

1f. Counting Patients Above an Age Threshold

Derivation: Leveraging your binary search result from Task 1e, calculate the total number of patients who are at least 41.5 years old in O(1) time following the O(logn) search.

Explanation: In your readme.md, detail how the index returned by binary search directly reveals the count of remaining elements in a sorted array.

1g. Age Range Queries (O(logn))

Range Function: Write a function that accepts low_age and high_age parameters and returns the count of patients where lowage ≤ age < highage in O(logn) time.

Validation: Document your test cases in your readme.md (including edge cases such as range bounds landing on exact patient ages, out-of-bounds ages, or empty ranges) and explain why your algorithm guarantees O(logn) execution.

<img src="testcases.png" alt="test cases" width="600">


1h. Multi-Criteria Range Queries (Age & Gender)

Extension: Adapt your indexing strategy or function so that it returns both the total count of patients and the specific count of male patients within the range [lowage , highage ), maintaining O(logn) search performance per query after initial setup.

Data Structure Design: In your readme.md, explain the structural choices or pre-computations (such as prefix sums or secondary indexing) you used to support sub-linear filtering on gender alongside age.