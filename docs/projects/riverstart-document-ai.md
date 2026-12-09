# Document AI

> Legacy project URL kept for compatibility. Use the canonical project link below.

> Document AI research for legal and finance teams, with extracted facts linked to the original passages.

## Summary
I develop a system that extracts facts from documents for legal and finance teams and links them to the original passages. In R&D, I evaluate local language models and hybrid retrieval, define the extraction output, and implement rules for reconciling records. I use staged checks to evaluate the results.

## Engineering decisions
Document extraction produces structured facts and source references for deterministic reconciliation and a specialist review packet. A separate retrieval path supplies reference passages for grounded answers. These paths have different contracts and evaluations; the diagram keeps them separate.

## Evaluation and current stage
The work is in staged R&D validation. My scope includes extraction contracts, retrieval experiments and versioned evaluations, with observability and rollback around deployment candidates. Source traceability and specialist review are part of acceptance.

## Project Figures

![Workflow diagram separating document extraction and deterministic case checks from reference retrieval and grounded answers](https://zack-dev-cm.github.io/docs/images/document-ai-verified-workflow.png)

Workflow diagram. Case checking and reference retrieval are distinct R&D paths.

## Project Link
https://zack-dev-cm.github.io/projects/document-ai.md

## Key Features
- Hybrid retrieval over document and relationship indexes
- Structured extraction and deterministic reconciliation
- Source citations and expert review of generated results
- Versioned evaluations, observability and rollback

## Tech Stack
- Python
- LangGraph
- LangChain
- Pydantic
- Qdrant
- Neo4j
- Local LLMs
- FastAPI

## Architecture Diagram
```mermaid
flowchart LR
  Case["Case documents"] --> Facts["Structured facts + source references"]
  Facts --> Checks["Deterministic reconciliation"]
  Checks --> Review["Specialist review packet"]
  References["Reference material"] --> Retrieve["Hybrid retrieval"]
  Retrieve --> Answer["Grounded answer + citations"]
```
