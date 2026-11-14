import os
from dotenv import load_dotenv
from langchain_community.document_loaders import PyPDFLoader
from langchain_text_splitters import RecursiveCharacterTextSplitter
from langchain_community.vectorstores import Chroma
from langchain_community.embeddings import HuggingFaceEmbeddings
from langchain_anthropic import ChatAnthropic
from langchain.chains import ConversationalRetrievalChain
from langchain.memory import ConversationBufferMemory

load_dotenv()

vectorstore = None
qa_chain = None


def  load_file(file_path):
    global vectorstore , qa_chain
    loader =PyPDFLoader(file_path)
    documents = loader.load() 
    splitter = RecursiveCharacterTextSplitter(chunk_size=500, chunk_overlap=50)
    chunks = splitter.split_documents(documents)
    embeddings = HuggingFaceEmbeddings(model_name="all-MiniLM-L6-v2")
    vectorstore = Chroma.from_documents(chunks, embeddings)
    llm = ChatAnthropic(
        api_key=os.getenv("ANTHROPIC_API_KEY"),
        model=os.getenv("CLAUDE_MODEL", "claude-sonnet-5-5"),
        temperature=0,
    )
    memory = ConversationBufferMemory(memory_key="chat_history", return_messages=True, output_key="answer")
    qa_chain = ConversationalRetrievalChain.from_llm(llm=llm, retriever=vectorstore.as_retriever(search_kwargs={"k": 4}), memory=memory, return_source_documents=True)
    return len(chunks)


def read_prompt(question):
    if qa_chain is None:
        raise ValueError("Please upload a PDF first")
    result = qa_chain.invoke({"question": question})
    sources = []
    for doc in result.get("source_documents", []):
        page = doc.metadata.get("page", "unknown")
        if page not in sources:
            sources.append(page + 1 if isinstance(page, int) else page)
    return {"answer": result["answer"], "sources": sources}