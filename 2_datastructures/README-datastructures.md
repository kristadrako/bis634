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

Visualization: Plot the distribution of patient genders.

Data Encoding: Document how gender is encoded in the XML dataset, listing all distinct categories found.

There are three value types in the data: female (165,293), male (158,992), and unknown (72).


<img src="gendcat.png" alt="gender categories" width="600">


<img src="gender_distribution.png" alt="gend dist" width="600">


This graph is not a super good visualization of the values because you really can't tell that there are 72 unknown values since it is such a small number compared to the female and male values. Given more time, I would probably label each bar the the number of values, or do something else to make it clear that unknown does not equal 0. 


1c. Age Sorting & Top-K Retrieval

Sort: Sort the patient dataset by age and store the ordered records in a list.

Oldest Patient: Identify the oldest patient in the dataset.


<img src="oldestpatient.png" alt="oldest patient" width="600">


1d. Algorithmic Trade-offs: Finding the Second-Oldest Patient

Linear Approach: Describe or implement an O(n) strategy to find the second-oldest patient without sorting the entire dataset (since sorting takes O(nlogn)time).

My code checks each patient once and keeps track of the oldest and second-oldest patients seen so far. This takes O(n) time and only requires storing two patient records. 


Conceptual Reflection: In your readme.md, discuss the trade-offs: when is it better to perform an O(n) single-pass extraction versus upfront O(nlogn) sorting followed by O(1)lookups?

A single pass is better when you are only looking for the second-oldest patient, because sorting the whole dataset takes more time: O(n log n). Sorting is more useful when you need to answer many questions using the same data. After sorting, you can retrieve the second-oldest patient in O(1) time and use binary search for age searches and range counts. Since the later parts of this exercise need those searches, sorting is useful overall but isn't always.

If two patients share the oldest age, my code counts them as the oldest and second-oldest patients. It does not require the second-oldest patient to have a different age.



1e. Binary Search for Specific Target Age

Implementation: Implement a binary search (bisection) algorithm on your sorted age index to locate the patient who is exactly 41.5 years old.

Reflection: Explain how your search algorithm handles target ages that fall between existing data points or match multiple identical entries.

My code uses np.searchsorted to find the left and right boundaries of age 41.5 in the sorted ages. The left boundary marks the first patient whose age is at least 41.5, and the right boundary marks the first patient whose age is greater than 41.5. Selecting the rows between them returns all patients who are exactly 41.5, including anyone sharing that age.

If the target falls between existing ages, both boundaries return the same index, so the selection is empty. Then there is no exact match. Each boundary search takes O(log n) time.




1f. Counting Patients Above an Age Threshold

Derivation: Leveraging your binary search result from Task 1e, calculate the total number of patients who are at least 41.5 years old in O(1) time following the O(logn) search.

Explanation: In your readme.md, detail how the index returned by binary search directly reveals the count of remaining elements in a sorted array.

The left index from part 1e gives the position of the first patient who is at least 41.5 years old. Every patient from that position onward meets the threshold so you can calculate the count with len(sorted_ages) - left_index. This includes patients who are exactly 41.5 and takes O(1) time once the O(log n) binary search is complete.



1g. Age Range Queries (O(logn))

Range Function: Write a function that accepts low_age and high_age parameters and returns the count of patients where lowage ≤ age < highage in O(logn) time.

Validation: Document your test cases in your readme.md (including edge cases such as range bounds landing on exact patient ages, out-of-bounds ages, or empty ranges) and explain why your algorithm guarantees O(logn) execution.

My function uses two binary searches to find the first age that is at least low_age and the first age that is at least high_age. Subtracting these gives us the number of patients in the range. This includes patients exactly at the lower bound and excludes patients exactly at the upper bound. 

I tested [0, 200) to cover the full dataset, [30, 40) for a typical age range, [41.5, 41.5) for an empty range, and [100, 5) for reversed bounds. Empty or reversed ranges return 0. Bounds outside the dataset return either index 0 or the array’s length, so they still produce the correct count.

Each binary search takes O(log n), and subtracting the indices takes O(1), so the function takes O(log n) overall.


<img src="testcases.png" alt="test cases" width="600">




1h. Multi-Criteria Range Queries (Age & Gender)

Extension: Adapt your indexing strategy or function so that it returns both the total count of patients and the specific count of male patients within the range [lowage , highage ), maintaining O(logn) search performance per query after initial setup.

Data Structure Design: In your readme.md, explain the structural choices or pre-computations (such as prefix sums or secondary indexing) you used to support sub-linear filtering on gender alongside age.

I use the age-sorted dataset and create a prefix sum that stores the running count of male patients. The prefix array begins with 0, so prefix[i] gives the number of male patients before index i. Building this array takes O(n) time and O(n) extra space, but then it only needs to be done once.

For each query, two binary searches find the start and end indices of the age range. end - start gives the total patient count, while prefix[end] - prefix[start] gives the male patient count. Both take O(1) time, so each query takes O(log n) overall. This avoids checking every patient’s gender again for each range.