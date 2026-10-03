Exercise 1: Efficiently Searching Patient Data

Objective: Inspect and parse patient records from an XML fileDownload patient records from an XML file, analyze demographic distributions, and construct efficient search strategies to query patient subsets by age and gender.

Background: Health records often arrive in structured markup formats like XML and require efficient in-memory indexing to support fast clinical or research queries. In this exercise, you will focus on conceptual choices: how data structure selection, sorting, and binary search design impact search efficiency, handling duplicate values, and answering range queries.


1a. Parse XML & Analyze Age Distribution

Histogram: Plot a histogram of patient ages. Explore different bin counts rather than accepting defaults, and defend your choice in your readme.md.

<img src="agedistoptions.png" alt="agedistoptions" width="600">

<img src="agedistfinal.png" alt="agedist" width="600">

I tried 10, 20, 40, and 80 bins before picking a final one. 10 and 20 bins were too condensed, as each bar spans several years and this mostly hides the shape of the data. 80 bins goes too far the other way because each bar is essentially 1 year and the chart gets kind of bumpy without adding any meaning. Therefore, I ended up going with 55 bins for the final chart because it's detailed enough to clearly see the shape (ages are fairly flat from 0-65, then drop off noticeably after that), but it's not so granular that it starts showing noise instead of a true pattern.


Duplicate Analysis: Determine whether multiple patients share the exact same age. Present code output or evidence for your finding in your readme.md.

<img src="duplicate.png" alt="duplicate" width="600">


I checked all 324,357 ages to see if any occurred more than once, and found zero exact duplicates. 

Conceptual Reflection: Discuss how the presence of duplicate age values impacts binary search algorithms (e.g., finding boundaries vs. finding any matching element) and how you addressed this in your logic. 

A normal binary search assumes each value only lives in one spot in the list, and once it finds an exact match, it just stops. That works if all you want to know is whether or not a value exists in a list, but it breaks down a little if a value shows up more than once since a regular binary search could land on any one of them depending on how the comparisons happen to go. It thus gives you an answer, but not necessarily the whole picture, since it has no way of telling you there are other matches as well.

There are two main things you could be looking for: finding any match or finding the boundaries of an entire group of matches/how many matches there actually are. Any-match search is enough if you just want a yes/no answer. But, if you need to know how many patients are a certain age, for example, or want all of them back, or want to count everyone of a certain age and older, you need the boundaries instead. Everything between those two spots is a then match, and everything outside isn't.

For 1e, I used a binary search to locate the patient who is exactly 41.5 years old. The left and right sides allow you to calculate the gap between the first and last occurence, or the total number of matches.


1b. Analyze Gender Distribution


There are three value types in the data: female (165,293), male (158,992), and unknown (72).

<img src="gendcat.png" alt="gender categories" width="600">


<img src="gender_distribution.png" alt="gend dist" width="600">


This graph is not a super good visualization of the values because you really can't tell that there are 72 unknown values since it is such a small number compared to the female and male values. Given more time, I would probably label each bar the the number of values, or do something else to make it clear that unknown does not equal 0. 


1c. Age Sorting & Top-K Retrieval

Oldest Patient: Identify the oldest patient in the dataset:


<img src="oldestpatient.png" alt="oldest patient" width="600">


1d. Algorithmic Trade-offs: Finding the Second-Oldest Patient

Linear Approach: Describe or implement an O(n) strategy to find the second-oldest patient without sorting the entire dataset (since sorting takes O(nlogn)time).

My code checks each patient once and keeps track of the oldest and second-oldest patients seen so far. This takes O(n) time and only requires storing two patient records. 


Conceptual Reflection: In your readme.md, discuss the trade-offs: when is it better to perform an O(n) single-pass extraction versus upfront O(nlogn) sorting followed by O(1)lookups?

A single pass is better when you are only looking for the second-oldest patient, because sorting the whole dataset takes more time: O(n log n). Sorting is more useful when you need to answer many questions using the same data. After sorting, you can retrieve the second-oldest patient in O(1) time and use binary search for age searches and range counts. Since the later parts of this exercise need those searches, sorting is useful overall but isn't always.

If two patients share the oldest age, my code counts them as the oldest and second-oldest patients. It does not require the second-oldest patient to have a different age.



1e. Binary Search for Specific Target Age

Reflection: Explain how your search algorithm handles target ages that fall between existing data points or match multiple identical entries:

My code uses np.searchsorted to find the left and right boundaries of age 41.5 in the sorted ages. The left boundary marks the first patient whose age is at least 41.5, and the right boundary marks the first patient whose age is greater than 41.5. Selecting the rows between them returns all patients who are exactly 41.5, including anyone sharing that age.

If the target falls between existing ages, both boundaries return the same index, so the selection is empty. Then there is no exact match. Each boundary search takes O(log n) time.




1f. Counting Patients Above an Age Threshold

Explanation: In your readme.md, detail how the index returned by binary search directly reveals the count of remaining elements in a sorted array:

The left index from part 1e gives the position of the first patient who is at least 41.5 years old. Every patient from that position onward meets the threshold so you can calculate the count with len(sorted_ages) - left_index. This includes patients who are exactly 41.5 and takes O(1) time once the O(log n) binary search is complete.



1g. Age Range Queries (O(logn))

Validation: Document your test cases in your readme.md (including edge cases such as range bounds landing on exact patient ages, out-of-bounds ages, or empty ranges) and explain why your algorithm guarantees O(logn) execution.

My function uses two binary searches to find the first age that is at least low_age and the first age that is at least high_age. Subtracting these gives us the number of patients in the range. This includes patients exactly at the lower bound and excludes patients exactly at the upper bound. 

I tested [0, 200) to cover the full dataset, [30, 40) for a typical age range, [41.5, 41.5) for an empty range, and [100, 5) for reversed bounds. Empty or reversed ranges return 0. Bounds outside the dataset return either index 0 or the array’s length, so they still produce the correct count.

Each binary search takes O(log n), and subtracting the indices takes O(1), so the function takes O(log n) overall.


<img src="testcases.png" alt="test cases" width="600">




1h. Multi-Criteria Range Queries (Age & Gender)

Data Structure Design: In your readme.md, explain the structural choices or pre-computations (such as prefix sums or secondary indexing) you used to support sub-linear filtering on gender alongside age:

I use the age-sorted dataset and create a prefix sum that stores the running count of male patients. The prefix array begins with 0, so prefix[i] gives the number of male patients before index i. Building this array takes O(n) time and O(n) extra space, but then it only needs to be done once.

For each query, two binary searches find the start and end indices of the age range. end - start gives the total patient count, and prefix[end] - prefix[start] counts the male patients. Both take O(1) time, so each query takes O(log n) overall. This avoids checking every patient’s gender again for each range. 




Exercise 2: Algorithm Analysis & Performance Measurement

Objective: Investigate the operational behavior and empirical runtime performance of two provided processing functions across different input data distributions and scales.

Background: In computational medicine and data processing, choosing the right algorithm depends heavily on both theoretical time complexity and the actual structure of incoming data (e.g., ordered, inverted, or chaotic sequences). In this exercise, you will examine two functions (alg1 and alg2), analyze how they transform input sequences, measure their execution times empirically using log-log plotting, and explore why data structure impacts performance.


2a. Functionality Identification & Conceptual Mechanics

Output Analysis: Run small test inputs through alg1 and alg2 to observe their output behavior. Document your test inputs and outputs in your readme.md:

<img src="inputoutput.png" alt="inout" width="600">


Conceptual Mechanics: Provide an intuitive, high-level explanation of how alg1 and alg2 accomplish their transformation. Focus on the core operational strategy of each approach (e.g., how elements shift, or how lists are decomposed and combined) rather than repeating the code line-by-line.

Both functions sort the input values from smallest to largest, and preserve duplicate values. They are also able to handle empty lists and lists with only one element contained in them. 

alg1 moves through the list repeatedly and compares neighboring values. If two values are in the wrong order, it swaps them, so larger values gradually move towards the end and vice versa. The function ends when it goes through the list without any more swaps. 

alg2 repeatedly splits the list in halves untl each piece has one value, and then combines these pieces in order by comparing the values and choosing the smallest one each time. 


2b. Benchmarking Strategy & Log-Log Scaling Analysis

Slope Interpretation: In your readme.md, discuss how the slope on a log-log plot relates to empirical Big-O scaling exponents.

data1
  alg1 slope: 1.95
  alg2 slope: 0.93
data2
  alg1 slope: 1.01
  alg2 slope: 1.04
data3
  alg1 slope: 2.08
  alg2 slope: 1.04

Both functions were timed logarithmically spaced input sizes. Each measurement was repeated three times, and the median was plotted. On a log-log plot, the slope shows how fast runtime increases as input size increases. A slope near 1 would suggest O(n) growth, where doubling the input would double the runtime. A slop near 2 would suggest O(n^2) runtime, so doubling the input quadruples the runtime. O(nlogn) growth usually gives a slope slightly above 1.

A steeper line, in this case, suggests that runtime increases faster as the input increases. Height of the line tell us which function is faster at that particular input size. 



2c. Evaluation & Data-Dependent Behavior

Data-Dependent Performance: Analyze why execution times vary across data1, data2, and data3. Explain the mechanics behind why the structure of the input data alters the execution paths or loop counts of each function.

For data1, the values are not sorted, so alg1 has to do repated passes, and the number of passes depends on how the values are arranged. Its runtime somewhat approaches quadratic growth.

For data2, the values are already sorted, so alg1 goes through the list only once and stops. Therefore, its runtime grows linearly with input size.

data3 has the values in the reverse order, so alg1 needs to make many passes as the values only move one position left with each pass. Its runtime therefore grows roughly quadratically.

alg2 splits and combines the list for all 3 datasets, even when the values are already sorted. The input order may change what happens as pieces are combined, but the number of splitting levels is constant, so its overall growth remains O(nlogn).


Algorithmic Selection: Recommend which function is preferred under different real-world data conditions, defending your choice by connecting your empirical plots with the underlying mechanics of the code.

If I already knew that the data was sorted, I would choose alg1, since it will finish after one pass, and its plot will have a slope near 1. For larger, reverse sorted, or data with unpredictable or unknown organization, I would choose alg2. It's runtime does not grow as quickly as alg1's, so it should perform better with increased input size. For small inputs, I might compare the measured times directly for future use. However, I would assume that for small inputs the difference in time may be trivial anyway. 