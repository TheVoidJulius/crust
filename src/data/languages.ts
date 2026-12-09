/** Languages Crust's editor supports. `monaco` is the editor's syntax mode. */
export interface Language {
  id: string;
  name: string;
  monaco: string;
  /** Code a new draft starts from: read the input, print the answer. */
  template: string;
}

export const LANGUAGES: Language[] = [
  {
    id: "cpp",
    name: "C++",
    monaco: "cpp",
    template: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);

    int n;
    cin >> n;

    cout << n << "\\n";
    return 0;
}
`,
  },
  {
    id: "python",
    name: "Python",
    monaco: "python",
    template: `import sys
input = sys.stdin.readline


def main():
    n = int(input())

    print(n)


main()
`,
  },
  {
    id: "java",
    name: "Java",
    monaco: "java",
    template: `import java.io.*;
import java.util.*;

public class Main {
    public static void main(String[] args) throws IOException {
        BufferedReader in = new BufferedReader(new InputStreamReader(System.in));
        int n = Integer.parseInt(in.readLine().trim());

        System.out.println(n);
    }
}
`,
  },
  {
    id: "javascript",
    name: "JavaScript",
    monaco: "javascript",
    template: `const lines = require("fs").readFileSync(0, "utf8").split("\\n");
const n = Number(lines[0]);

console.log(n);
`,
  },
  {
    id: "kotlin",
    name: "Kotlin",
    monaco: "kotlin",
    template: `fun main() {
    val n = readln().trim().toInt()

    println(n)
}
`,
  },
  {
    id: "rust",
    name: "Rust",
    monaco: "rust",
    template: `use std::io::{self, Read};

fn main() {
    let mut input = String::new();
    io::stdin().read_to_string(&mut input).unwrap();
    let mut it = input.split_ascii_whitespace();
    let n: i64 = it.next().unwrap().parse().unwrap();

    println!("{}", n);
}
`,
  },
  {
    id: "go",
    name: "Go",
    monaco: "go",
    template: `package main

import (
	"bufio"
	"fmt"
	"os"
)

func main() {
	in := bufio.NewReader(os.Stdin)
	var n int
	fmt.Fscan(in, &n)

	fmt.Println(n)
}
`,
  },
];

export const DEFAULT_LANGUAGE = "cpp";

export const languageById = (id: string): Language => LANGUAGES.find((l) => l.id === id) ?? LANGUAGES[0];
