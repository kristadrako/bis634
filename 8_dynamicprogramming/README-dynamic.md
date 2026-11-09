# Studio Exercise 8 – Dynamic Programming – Analyzing Gene Signaling Pathways

## Experimental Results

### Results

Minimum Signal Latency: 7.50 minutes  
Co-Optimal Path Count: 4  
Bottleneck Target Genes: AKT1, PDK1, PIK3CA

## Written Answers

### How would I count near-optimal pathways?

To count near-optimal pathways, I would first calculate the minimum latency and add the threshold δ to determine the maximum allowed time. For example, since the minimum latency in this network is 7.5 minutes, a δ of 0.5 minutes would include all pathways taking at most 8 minutes. I would then modify the forward DP sweep so that each node stores multiple arrival times and the number of pathways achieving each time. For each outgoing connection, the code would add its weight to each stored arrival time and pass the corresponding count to the next node. At MYC, I would sum the counts for all arrival times within the threshold.

The original approach only stores the minimum arrival time and its pathway count, so it discards slower routes even when they might still fall within the allowed threshold. Simply combining all pathway counts at a node would also lose information about how much time each pathway has already used. The additional state therefore needs to connect each arrival time with its pathway count.

### How does graph DP compare with grid DP?

Topological ordering serves the same purpose as nested loops in sequence alignment because both ensure that the values needed for a calculation have already been computed. In Smith-Waterman, each cell depends on the cells above, to the left, and diagonally above-left. Processing the matrix row by row ensures that these values are available before the next cell is evaluated.

A gene network does not have the same regular arrangement, so its processing order must come from the connections between genes. Topological ordering places upstream genes before their downstream targets. This allows each gene’s minimum latency and pathway count to be finalized before they are used in later calculations.

### What happens if the network contains a feedback loop?

If the network contains a directed cycle, the topological ordering procedure cannot process every node. Each node in the cycle still has an incoming connection from another node in that cycle, so none becomes available for processing. The provided code detects this when the number of processed nodes is smaller than the total number of nodes and raises an error. The forward DP sweep therefore cannot proceed in the required order.

However, positive edge weights mean that traveling around a cycle always adds time. Removing the cycle from a route would make that route faster, so repeatedly following the loop cannot reduce the shortest distance. A shortest distance therefore remains well-defined for any reachable target, even though the DAG-based approach fails. An algorithm such as Dijkstra’s could calculate that distance without requiring a topological ordering.