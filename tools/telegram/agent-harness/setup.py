from setuptools import find_namespace_packages, setup

setup(
    name="cli-anything-telegram",
    version="1.0.0",
    description="Telegram Bot API from the command line, for people and AI agents",
    packages=find_namespace_packages(include=["cli_anything.*"]),
    package_data={"cli_anything.telegram": ["skills/*.md", "README.md"]},
    install_requires=["click>=8.0.0", "prompt-toolkit>=3.0.0"],
    entry_points={"console_scripts": [
        "cli-anything-telegram=cli_anything.telegram.telegram_cli:main"]},
    python_requires=">=3.10",
)
