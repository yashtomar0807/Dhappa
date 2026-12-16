export const QUESTIONS = [
  {
    id: 'reverse-string',
    functionName: 'reverseString',
    arguments: [['hello'], ['AegisProctor'], ['a']],
    title: '1. Reverse a String',
    description:
      'Write a function <code>reverseString(str)</code> that takes a string as input and returns it reversed. Your solution should operate in <b>O(N)</b> time complexity.',
    constraints:
      '<b>Constraints:</b> 1 <= str.length <= 10^5. Characters consist of printable ASCII.',
    starters: {
      javascript: `function reverseString(str) {\n  // Write your O(N) solution here\n  let reversed = "";\n  for (let i = str.length - 1; i >= 0; i--) {\n    reversed += str[i];\n  }\n  return reversed;\n}`,
      python: `def reverse_string(s: str) -> str:\n    # Write your O(N) solution here\n    return s[::-1]`,
      cpp: `#include <string>\nusing namespace std;\n\nstring reverseString(string s) {\n    int n = s.length();\n    for (int i = 0; i < n / 2; i++) {\n        swap(s[i], s[n - i - 1]);\n    }\n    return s;\n}`,
      java: `public class Solution {\n    public static String reverseString(String str) {\n        return new StringBuilder(str).reverse().toString();\n    }\n}`,
    },
    tests: [
      { input: '"hello"', expected: '"olleh"' },
      { input: '"AegisProctor"', expected: '"rotcorPsigeA"' },
      { input: '"a"', expected: '"a"' },
    ],
  },
  {
    id: 'two-sum',
    functionName: 'twoSum',
    arguments: [
      [[2, 7, 11, 15], 9],
      [[3, 2, 4], 6],
      [[3, 3], 6],
    ],
    title: '2. Two Sum',
    description:
      'Given an array of integers <code>nums</code> and an integer <code>target</code>, return indices of the two numbers such that they add up to <code>target</code>. Assume each input has exactly one solution.',
    constraints: '<b>Constraints:</b> 2 <= nums.length <= 10^4. Exactly one valid answer exists.',
    starters: {
      javascript: `function twoSum(nums, target) {\n  const map = new Map();\n  for (let i = 0; i < nums.length; i++) {\n    const complement = target - nums[i];\n    if (map.has(complement)) {\n      return [map.get(complement), i];\n    }\n    map.set(nums[i], i);\n  }\n  return [];\n}`,
      python: `def two_sum(nums, target):\n    seen = {}\n    for i, num in enumerate(nums):\n        complement = target - num\n        if complement in seen:\n            return [seen[complement], i]\n        seen[num] = i\n    return []`,
      cpp: `#include <vector>\n#include <unordered_map>\nusing namespace std;\n\nvector<int> twoSum(vector<int>& nums, int target) {\n    unordered_map<int, int> map;\n    for (int i = 0; i < nums.size(); i++) {\n        int comp = target - nums[i];\n        if (map.count(comp)) return {map[comp], i};\n        map[nums[i]] = i;\n    }\n    return {};\n}`,
      java: `import java.util.*;\npublic class Solution {\n    public static int[] twoSum(int[] nums, int target) {\n        Map<Integer, Integer> map = new HashMap<>();\n        for (int i = 0; i < nums.length; i++) {\n            int comp = target - nums[i];\n            if (map.containsKey(comp)) return new int[]{map.get(comp), i};\n            map.put(nums[i], i);\n        }\n        return new int[0];\n    }\n}`,
    },
    tests: [
      { input: '[2, 7, 11, 15], target = 9', expected: '[0, 1]' },
      { input: '[3, 2, 4], target = 6', expected: '[1, 2]' },
      { input: '[3, 3], target = 6', expected: '[0, 1]' },
    ],
  },
  {
    id: 'valid-anagram',
    functionName: 'isAnagram',
    arguments: [
      ['anagram', 'nagaram'],
      ['rat', 'car'],
      ['aegis', 'giesa'],
    ],
    title: '3. Valid Anagram',
    description:
      'Given two strings <code>s</code> and <code>t</code>, return <code>true</code> if <code>t</code> is an anagram of <code>s</code>, and <code>false</code> otherwise.',
    constraints: '<b>Constraints:</b> 1 <= s.length, t.length <= 5 * 10^4.',
    starters: {
      javascript: `function isAnagram(s, t) {\n  if (s.length !== t.length) return false;\n  const count = {};\n  for (let char of s) count[char] = (count[char] || 0) + 1;\n  for (let char of t) {\n    if (!count[char]) return false;\n    count[char]--;\n  }\n  return true;\n}`,
      python: `def is_anagram(s: str, t: str) -> bool:\n    if len(s) != len(t): return False\n    from collections import Counter\n    return Counter(s) == Counter(t)`,
      cpp: `#include <string>\n#include <algorithm>\nusing namespace std;\n\nbool isAnagram(string s, string t) {\n    if (s.length() != t.length()) return false;\n    sort(s.begin(), s.end());\n    sort(t.begin(), t.end());\n    return s == t;\n}`,
      java: `import java.util.Arrays;\npublic class Solution {\n    public static boolean isAnagram(String s, String t) {\n        if (s.length() != t.length()) return false;\n        char[] sArr = s.toCharArray(), tArr = t.toCharArray();\n        Arrays.sort(sArr); Arrays.sort(tArr);\n        return Arrays.equals(sArr, tArr);\n    }\n}`,
    },
    tests: [
      { input: 's = "anagram", t = "nagaram"', expected: 'true' },
      { input: 's = "rat", t = "car"', expected: 'false' },
      { input: 's = "aegis", t = "giesa"', expected: 'true' },
    ],
  },
];
