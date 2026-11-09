# Studio Exercise 2 – Data Structures

## Exercise 1 – Efficiently Searching Patient Data

### How did I choose the histogram bins?

<img src="agedistoptions.png" alt="agedistoptions" width="600">

<img src="agedistfinal.png" alt="agedist" width="600">

I tried 10, 20, 40, and 80 bins before picking a final one. 10 and 20 bins were too condensed, as each bar spans several years and this mostly hides the shape of the data. 80 bins goes too far the other way because each bar is essentially 1 year and the chart gets kind of bumpy without adding any meaning. Therefore, I ended up going with 55 bins for the final chart because it's detailed enough to clearly see the shape (ages are fairly flat from 0-65, then drop off noticeably after that), but it's not so granular that it starts showing noise instead of a true pattern.

### Were there any duplicate ages?

<img src="duplicate.png" alt="duplicate" width="600">

I checked all 324,357 ages to see if any occurred more than once, and found zero exact duplicates.

### How do duplicate values affect binary search?

A normal binary search assumes each value only lives in one spot in the list, and once it finds an exact match, it just stops. That works if all you want to know is whether or not a value exists in a list, but it breaks down a little if a value shows up more than once since a regular binary search could land on any one of them depending on how the comparisons happen to go. It thus gives you an answer, but not necessarily the whole picture, since it has no way of telling you there are other matches as well.

There are two main things you could be looking for: finding any match or finding the boundaries of an entire group of matches/how many matches there actually are. Any-match search is enough if you just want a yes/no answer. But, if you need to know how many patients are a certain age, for example, or want all of them back, or want to count everyone of a certain age and older, you need the boundaries instead. Everything between those two spots is a then match, and everything outside isn't.

For 1e, I used a binary search to locate the patient who is exactly 41.5 years old. The left and right sides allow you to calculate the gap between the first and last occurence, or the total number of matches.

### What was the gender distribution?

There are three value types in the data: female (165,293), male (158,992), and unknown (72).

<img src="gendcat.png" alt="gender categories" width="600">

<img src="gender_distribution.png" alt="gend dist" width="600">

This graph is not a super good visualization of the values because you really can't tell that there are 72 unknown values since it is such a small number compared to the female and male values. Given more time, I would probably label each bar the the number of values, or do something else to make it clear that unknown does not equal 0.

### Who was the oldest patient?

<img src="oldestpatient.png" alt="oldest patient" width="600">

### How did I find the second-oldest patient without sorting?

My code checks each patient once and keeps track of the oldest and second-oldest patients seen so far. This takes O(n) time and only requires storing two patient records.

### When is a single pass better than sorting?

A single pass is better when you are only looking for the second-oldest patient, because sorting the whole dataset takes more time: O(n log n). Sorting is more useful when you need to answer many questions using the same data. After sorting, you can retrieve the second-oldest patient in O(1) time and use binary search for age searches and range counts. Since the later parts of this exercise need those searches, sorting is useful overall but isn't always.

If two patients share the oldest age, my code counts them as the oldest and second-oldest patients. It does not require the second-oldest patient to have a different age.

### How does the search handle exact matches or ages between values?

My code uses np.searchsorted to find the left and right boundaries of age 41.5 in the sorted ages. The left boundary marks the first patient whose age is at least 41.5, and the right boundary marks the first patient whose age is greater than 41.5. Selecting the rows between them returns all patients who are exactly 41.5, including anyone sharing that age.

If the target falls between existing ages, both boundaries return the same index, so the selection is empty. Then there is no exact match. Each boundary search takes O(log n) time.

### How does binary search help count patients above an age threshold?

The left index from part 1e gives the position of the first patient who is at least 41.5 years old. Every patient from that position onward meets the threshold so you can calculate the count with len(sorted_ages) - left_index. This includes patients who are exactly 41.5 and takes O(1) time once the O(log n) binary search is complete.

### How did I test the age range queries?

My function uses two binary searches to find the first age that is at least low_age and the first age that is at least high_age. Subtracting these gives us the number of patients in the range. This includes patients exactly at the lower bound and excludes patients exactly at the upper bound.

I tested [0, 200) to cover the full dataset, [30, 40) for a typical age range, [41.5, 41.5) for an empty range, and [100, 5) for reversed bounds. Empty or reversed ranges return 0. Bounds outside the dataset return either index 0 or the array’s length, so they still produce the correct count.

Each binary search takes O(log n), and subtracting the indices takes O(1), so the function takes O(log n) overall.

<img src="testcases.png" alt="test cases" width="600">

### How did I combine age and gender queries efficiently?

I use the age-sorted dataset and create a prefix sum that stores the running count of male patients. The prefix array begins with 0, so prefix[i] gives the number of male patients before index i. Building this array takes O(n) time and O(n) extra space, but then it only needs to be done once.

For each query, two binary searches find the start and end indices of the age range. end - start gives the total patient count, and prefix[end] - prefix[start] counts the male patients. Both take O(1) time, so each query takes O(log n) overall. This avoids checking every patient’s gender again for each range.

## Exercise 2 – Algorithm Analysis and Performance Measurement

### What did the functions return for small test inputs?

<img src="inputoutput.png" alt="inout" width="600">

### How do alg1 and alg2 work?

Both functions sort the input values from smallest to largest, and preserve duplicate values. They are also able to handle empty lists and lists with only one element contained in them.

alg1 moves through the list repeatedly and compares neighboring values. If two values are in the wrong order, it swaps them, so larger values gradually move towards the end and vice versa. The function ends when it goes through the list without any more swaps.

alg2 repeatedly splits the list in halves untl each piece has one value, and then combines these pieces in order by comparing the values and choosing the smallest one each time.

### How did I measure runtime, and what do the slopes show?

data1: alg1 slope: 2.11, alg2 slope: 1.02

data2: alg1 slope: 0.97, alg2 slope: 1.05

data3: alg1 slope: 1.99, alg2 slope: 1.03

I timed both functions using logarithmically spaced input sizes from 100 to 1,000,000. Data generation happened before timing, and each measurement was repeated three times, with the median recorded. I tested alg2 across the full range for all three datasets. For alg1, I tested the full range on already-sorted data2 but stopped at 10,000 for data1 and data3 because its quadratic growth makes larger unsorted inputs impractical. The plots therefore show different tested ranges for those combinations.

On a log-log plot, the slope estimates how runtime grows with input size over the tested range. A slope near 1 suggests approximately linear growth, where doubling the input roughly doubles runtime. A slope near 2 suggests approximately quadratic growth, where doubling the input roughly quadruples runtime. O(n log n) growth generally produces a slope slightly above 1. These measured slopes provide evidence about scaling but do not prove an algorithm’s complexity. A steeper line indicates faster runtime growth. The height of the line shows which function is faster at a particular input size.

alg1’s slopes were close to 2 for data1 and data3, consistent with quadratic growth on unsorted and reverse-sorted inputs. Its slope of 0.97 for already-sorted data2 was close to linear growth, which matches its stopping after one pass. alg2’s slopes ranged from 1.02 to 1.05 across the three datasets, consistent with the slightly faster-than-linear growth expected from O(n log n). Its scaling was also much less affected by input order.

<img src="data123plot.png" alt="Runtime comparison across input distributions" width="1000">

### Why does input order affect performance?

For data1, the values are not sorted, so alg1 has to do repated passes, and the number of passes depends on how the values are arranged. Its runtime somewhat approaches quadratic growth.

For data2, the values are already sorted, so alg1 goes through the list only once and stops. Therefore, its runtime grows linearly with input size.

data3 has the values in the reverse order, so alg1 needs to make many passes as the values only move one position left with each pass. Its runtime therefore grows roughly quadratically.

alg2 splits and combines the list for all three datasets, even when the values are already sorted. The number of splitting levels grows approximately as log₂(n), and each level involves O(n) work across the sublists. Input order can change the comparisons during merging, but its overall growth remains O(n log n).

### Which function would I choose for different datasets?

If I already knew that the data was sorted, I would choose alg1, since it will finish after one pass, and its plot will have a slope near 1. For larger, reverse sorted, or data with unpredictable or unknown organization, I would choose alg2. It's runtime does not grow as quickly as alg1's, so it should perform better with increased input size. For small inputs, I might compare the measured times directly for future use. However, I would assume that for small inputs the difference in time may be trivial anyway.