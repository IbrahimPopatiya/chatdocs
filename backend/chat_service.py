from openai import OpenAI
import os
from dotenv import load_dotenv
from typing import List, Dict, Any, Optional
import json
import traceback

load_dotenv()

class ChatService:
    def __init__(self):
        try:
            api_key = os.getenv("OPENROUTER_API_KEY")
            if not api_key:
                raise ValueError("OPENROUTER_API_KEY not found in environment variables")
            
            print(f"Initializing OpenRouter client with API key: {api_key[:5]}...")
            
            self.client = OpenAI(
                base_url="https://openrouter.ai/api/v1",
                api_key=os.getenv("OPENROUTER_API_KEY"),
                default_headers={
                    "HTTP-Referer": "http://localhost:5173",
                    "X-Title": "AI Chatbot"
                }
            )
            self.model = "google/gemma-3-27b-it:free"
            self.system_message = {
                "role": "system",
                "content": "You are a concise AI assistant. Keep responses brief and to the point, under 50 tokens. Focus on essential information only. If the user provides an image and asks for code, generate the code based on the image."
            }
            print("ChatService initialized successfully")
        except Exception as e:
            print(f"Error initializing ChatService: {str(e)}")
            print(traceback.format_exc())
            raise

    def _format_messages(self, conversation_history: List[Dict[str, Any]], current_image_url: Optional[str] = None) -> List[Dict[str, Any]]:
        """Format conversation history for the OpenRouter API, including images"""
        messages = [self.system_message]
        for msg in conversation_history:
            if msg.get("is_user"):
                content_parts = []
                if msg.get("content"):
                    content_parts.append({"type": "text", "text": msg["content"]})
                if msg.get("image_url"):
                    content_parts.append({"type": "image_url", "image_url": {"url": msg["image_url"]}})
                messages.append({"role": "user", "content": content_parts})
            else:
                messages.append({"role": "assistant", "content": msg["content"]})

        return messages

    async def get_chat_response(
        self,
        user_message: str,
        conversation_history: List[Dict[str, Any]] = None,
        image_url: Optional[str] = None
    ) -> Dict[str, Any]:
        """Get a response from the AI model, with optional image input"""
        try:
            print(f"Getting chat response for message: {user_message[:50]}... with image: {image_url}")
            
            # Format conversation history with the new image if provided
            messages = self._format_messages(conversation_history or [], image_url)

            # Add the current user message, potentially with an image
            user_content_parts = []
            if user_message:
                user_content_parts.append({"type": "text", "text": user_message})
            if image_url:
                user_content_parts.append({"type": "image_url", "image_url": {"url": image_url}})

            messages.append({"role": "user", "content": user_content_parts})
            
            print(f"Sending request to OpenRouter with model: {self.model}")
            print(f"Messages: {json.dumps(messages, indent=2)}")

            # Get response from OpenRouter with limited tokens
            response = self.client.chat.completions.create(
                model=self.model,
                messages=messages,
                temperature=0.7,
                max_tokens=50,
                presence_penalty=0.6,
                frequency_penalty=0.6
            )

            # Extract and return the response
            ai_response = response.choices[0].message.content
            print(f"Received response: {ai_response[:50]}...")
            
            return {
                "content": ai_response,
                "is_user": False
            }

        except Exception as e:
            print(f"Error in chat service: {str(e)}")
            print("Full error details:")
            print(traceback.format_exc())
            return {
                "content": f"I apologize, but I'm having trouble processing your request right now. Error: {str(e)}",
                "is_user": False
            }

    def generate_conversation_title(self, first_message: str) -> str:
        """Generate a title for a new conversation based on the first message"""
        try:
            print(f"Generating title for message: {first_message[:50]}...")
            
            response = self.client.chat.completions.create(
                model=self.model,
                messages=[
                    self.system_message,
                    {
                        "role": "user",
                        "content": f"Generate a short title (max 3 words) for: {first_message}"
                    }
                ],
                temperature=0.7,
                max_tokens=20
            )
            title = response.choices[0].message.content.strip()
            print(f"Generated title: {title}")
            return title
        except Exception as e:
            print(f"Error generating conversation title: {str(e)}")
            print(traceback.format_exc())
            return "New Chat" 