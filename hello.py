import random
from datetime import datetime

GREETINGS = [
    "Hello",
    "Hi",
    "Hey there",
    "Greetings",
    "Howdy",
    "Welcome",
]

MOODS = [
    "ready to build something cool",
    "curious and creative",
    "in the mood for a tiny adventure",
    "powered by coffee and good ideas",
    "focused and unstoppable",
]

def main():
    name = input("What's your name? ").strip() or "friend"
    greeting = random.choice(GREETINGS)
    mood = random.choice(MOODS)
    now = datetime.now().strftime("%A, %B %d, %Y at %I:%M %p")

    print("\n" + "=" * 50)
    print(f"{greeting}, {name}!")
    print(f"Today is {now}.")
    print(f"You seem {mood}.")
    print("\nHere’s a tiny message for you:")
    print("✨ Keep going — small steps still move you forward. ✨")
    print("=" * 50 + "\n")

if __name__ == "__main__":
    main()

