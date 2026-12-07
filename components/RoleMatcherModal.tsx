'use client'

import {
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalFooter,
  ModalCloseButton,
  Drawer,
  DrawerOverlay,
  DrawerContent,
  DrawerHeader,
  DrawerBody,
  DrawerFooter,
  DrawerCloseButton,
  Textarea,
  Button,
  VStack,
  Text,
  HStack,
  Box,
  Heading,
  Skeleton,
  useBreakpointValue,
  IconButton,
  Badge,
} from '@chakra-ui/react'
import { useState, useRef, useEffect, Fragment } from 'react'
import { FiUpload, FiX } from 'react-icons/fi'
import { ArrowRight, Sparkle, Check } from '@phosphor-icons/react'
import type { RoleMatchResult, RoleMatchError, FitLevel } from '@/lib/role-match-types'

const CONTACT_EMAIL = 'yosoh.amin@gmail.com'
const MIN_CHARS = 250

const FIT_META: Record<FitLevel, { label: string; color: string; bg: string; steps: number }> = {
  strong: { label: 'Strong match', color: 'green.700', bg: 'green.50', steps: 4 },
  good: { label: 'Good match', color: 'blue.700', bg: 'blue.50', steps: 3 },
  stretch: { label: 'Stretch', color: 'orange.700', bg: 'orange.50', steps: 2 },
  exploratory: { label: 'Exploratory', color: 'gray.700', bg: 'gray.100', steps: 1 },
}

const ERROR_COPY: Record<RoleMatchError, string> = {
  too_short: 'Paste the full job ad, including the requirements or responsibilities. A few keywords are not enough for a fair read.',
  not_a_job_ad: "That doesn't look like a job ad. Paste the role description and I'll take a look.",
  rate_limited: "You've run a few analyses already. Give it a little while, or just email me about the role.",
  quota: 'The AI analysis has hit its limit for today. Email me the role and I’ll reply personally.',
  unavailable: 'The AI analysis is unavailable right now. Email me the role and I’ll reply personally.',
  bad_request: 'Something went wrong with that request. Please try again.',
  network: 'Connection problem. Check your internet and try again.',
}

// Renders **bold** segments from the model output.
function RichText({ children }: { children: string }) {
  const parts = (children || '').split(/(\*\*[^*]+\*\*)/g)
  return (
    <>
      {parts.map((part, i) =>
        part.startsWith('**') && part.endsWith('**') ? (
          <Text as="span" key={i} fontWeight="semibold" color="gray.900">
            {part.slice(2, -2)}
          </Text>
        ) : (
          <Fragment key={i}>{part}</Fragment>
        )
      )}
    </>
  )
}

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <Text fontSize="xs" fontWeight="semibold" letterSpacing="0.08em" textTransform="uppercase" color="gray.500" mb={3}>
      {children}
    </Text>
  )
}

interface RoleMatcherModalProps {
  isOpen: boolean
  onClose: () => void
}

export default function RoleMatcherModal({ isOpen, onClose }: RoleMatcherModalProps) {
  // Pause the hero gallery while the modal is open: the blurred backdrop
  // otherwise re-blurs the moving images every frame, which shimmers.
  useEffect(() => {
    if (!isOpen) return
    document.documentElement.dataset.modalOpen = 'true'
    return () => { delete document.documentElement.dataset.modalOpen }
  }, [isOpen])

  const [jobAd, setJobAd] = useState('')
  const [isAnalyzing, setIsAnalyzing] = useState(false)
  const [loadingStep, setLoadingStep] = useState(0)
  const [result, setResult] = useState<RoleMatchResult | null>(null)
  const [error, setError] = useState<RoleMatchError | null>(null)
  const [fileMessage, setFileMessage] = useState('')
  const [uploadedFile, setUploadedFile] = useState<File | null>(null)
  const [isProcessingFile, setIsProcessingFile] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const isMobile = useBreakpointValue({ base: true, lg: false })

  const extractText = async (file: File): Promise<string> => {
    if (file.type === 'text/plain') return file.text()

    if (file.type === 'application/pdf') {
      const pdfjsLib = await import('pdfjs-dist')
      pdfjsLib.GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).toString()
      const pdf = await pdfjsLib.getDocument({ data: await file.arrayBuffer() }).promise
      let text = ''
      for (let i = 1; i <= pdf.numPages; i++) {
        const page = await pdf.getPage(i)
        const content = await page.getTextContent()
        text += content.items.map((item: any) => item.str ?? '').join(' ') + '\n'
      }
      return text.trim()
    }

    // Images: OCR, loaded only when someone actually uploads a screenshot.
    const { default: Tesseract } = await import('tesseract.js')
    const out = await Tesseract.recognize(file, 'eng')
    return out.data.text.trim()
  }

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return

    const allowed = ['image/jpeg', 'image/png', 'image/jpg', 'application/pdf', 'text/plain']
    if (!allowed.includes(file.type)) {
      setFileMessage('Upload a PDF, TXT, JPG or PNG.')
      return
    }
    if (file.size > 10 * 1024 * 1024) {
      setFileMessage('The file must be smaller than 10 MB.')
      return
    }

    setUploadedFile(file)
    setFileMessage('')
    setError(null)
    setIsProcessingFile(true)
    try {
      const text = await extractText(file)
      if (!text) {
        setFileMessage("I couldn't read any text from that file. Paste the job ad instead.")
      } else {
        setJobAd(text)
      }
    } catch (e) {
      console.error('File processing error:', e)
      setFileMessage("I couldn't read that file. Paste the job ad instead.")
      setUploadedFile(null)
    } finally {
      setIsProcessingFile(false)
    }
  }

  const resetFile = () => {
    setUploadedFile(null)
    setFileMessage('')
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  const handleAnalyze = async () => {
    if (jobAd.trim().length < MIN_CHARS) {
      setError('too_short')
      return
    }
    setError(null)
    setIsAnalyzing(true)
    setLoadingStep(0)
    const timers = [setTimeout(() => setLoadingStep(1), 900), setTimeout(() => setLoadingStep(2), 2600)]
    try {
      const res = await fetch('/api/role-match', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jobAd }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setError((data?.error as RoleMatchError) || 'unavailable')
      } else {
        setResult(data as RoleMatchResult)
      }
    } catch {
      setError('network')
    } finally {
      timers.forEach(clearTimeout)
      setIsAnalyzing(false)
    }
  }

  const handleClose = () => {
    setJobAd('')
    setResult(null)
    setError(null)
    resetFile()
    onClose()
  }

  const mailto = (subject: string, body: string) =>
    window.open(`mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`)

  const emailAboutRole = () => {
    const role = result?.roleTitle ? ` – ${result.roleTitle}` : ''
    mailto(
      `Role match${role}`,
      `Hi Amin,\n\nI ran a role match on your portfolio${result?.roleTitle ? ` for the ${result.roleTitle} role` : ''} and would like to talk.\n\n`
    )
  }

  const emailManual = () =>
    mailto(
      'Role match request',
      `Hi Amin,\n\nThe role match on your site wasn't available, so here is the role:\n\n${jobAd.slice(0, 1500)}\n`
    )

  const openCase = () => {
    const title = result?.project.title
    handleClose()
    if (title) setTimeout(() => window.dispatchEvent(new CustomEvent('open-project', { detail: title })), 350)
  }

  const showManualContact = error === 'quota' || error === 'unavailable' || error === 'rate_limited'
  const charCount = jobAd.trim().length

  // ---------- Views ----------
  const LOADING_STEPS = ['Reading the job ad', 'Comparing it with my experience', 'Writing a short summary']
  const loadingView = (
    <VStack spacing={4} align="stretch" py={6} aria-live="polite" aria-busy>
      {LOADING_STEPS.map((label, i) => {
        const state = i < loadingStep ? 'done' : i === loadingStep ? 'active' : 'todo'
        return (
          <HStack key={label} spacing={3} opacity={state === 'todo' ? 0.4 : 1} transition="opacity 0.3s">
            <Box
              w="20px"
              h="20px"
              borderRadius="full"
              display="flex"
              alignItems="center"
              justifyContent="center"
              bg={state === 'done' ? 'gray.900' : 'transparent'}
              border="1.5px solid"
              borderColor={state === 'todo' ? 'gray.300' : 'gray.900'}
              color="white"
              flexShrink={0}
            >
              {state === 'done' && <Check size={11} weight="bold" />}
              {state === 'active' && <Box className="rm-pulse" w="6px" h="6px" borderRadius="full" bg="gray.900" />}
            </Box>
            <Text fontSize="md" color={state === 'todo' ? 'gray.500' : 'gray.900'}>
              {label}
            </Text>
          </HStack>
        )
      })}
    </VStack>
  )

  const inputView = (
    <VStack spacing={3} align="stretch">
      <Box
        border="1px solid"
        borderColor="gray.200"
        borderRadius="xl"
        bg="gray.50"
        transition="border-color 0.2s, background 0.2s"
        _focusWithin={{ borderColor: 'gray.400', bg: 'white' }}
      >
        <Textarea
          aria-label="Job ad"
          placeholder="Paste the job ad here…"
          value={jobAd}
          onChange={(e) => {
            setJobAd(e.target.value)
            if (error === 'too_short') setError(null)
          }}
          rows={isMobile ? 9 : 11}
          fontSize="md"
          resize="none"
          border="none"
          bg="transparent"
          px={5}
          pt={4}
          _focusVisible={{ boxShadow: 'none' }}
          isDisabled={isProcessingFile}
        />
        <HStack justify="space-between" px={3} pb={3} pt={1}>
          {uploadedFile ? (
            <HStack spacing={1} minW={0} pl={2}>
              <Text fontSize="sm" color="gray.600" noOfLines={1}>
                {isProcessingFile ? 'Reading ' : ''}
                {uploadedFile.name}
                {isProcessingFile ? '…' : ''}
              </Text>
              {!isProcessingFile && (
                <IconButton aria-label="Remove file" icon={<FiX />} size="xs" variant="ghost" onClick={resetFile} />
              )}
            </HStack>
          ) : (
            <Button
              size="sm"
              variant="ghost"
              fontWeight="medium"
              color="gray.600"
              leftIcon={<FiUpload />}
              onClick={() => fileInputRef.current?.click()}
              isDisabled={isAnalyzing}
            >
              Upload PDF or image
            </Button>
          )}
          <Text fontSize="xs" color="gray.400" pr={2} flexShrink={0} sx={{ fontVariantNumeric: 'tabular-nums' }}>
            {charCount < MIN_CHARS ? `${charCount}/${MIN_CHARS}` : `${charCount}`}
          </Text>
        </HStack>
      </Box>

      {(fileMessage || error) && (
        <Box role="status">
          <Text fontSize="sm" color={showManualContact ? 'orange.700' : 'gray.600'} lineHeight="1.6">
            {fileMessage || (error ? ERROR_COPY[error] : '')}
            {showManualContact && (
              <Button variant="link" size="sm" ml={1} color="gray.900" textDecoration="underline" onClick={emailManual}>
                Email me the role
              </Button>
            )}
          </Text>
        </Box>
      )}
    </VStack>
  )

  // "**Label** – sentence" from the model becomes a bold label and a sentence.
  const splitPoint = (s: string) => {
    const m = s.match(/^\*\*([^*]+)\*\*\s*[–—:-]?\s*(.*)$/)
    return m ? { label: m[1], text: m[2] } : { label: '', text: s }
  }

  const PointList = ({ items, tone }: { items: string[]; tone: 'match' | 'grow' }) => (
    <VStack spacing={0} align="stretch" border="1px solid" borderColor="gray.200" borderRadius="xl" overflow="hidden">
      {items.map((raw, i) => {
        const { label, text } = splitPoint(raw)
        return (
          <HStack key={i} align="start" spacing={3} px={4} py={3.5} borderTop={i ? '1px solid' : 'none'} borderColor="gray.100">
            <Box
              mt="2px"
              flexShrink={0}
              w="20px"
              h="20px"
              borderRadius="full"
              display="flex"
              alignItems="center"
              justifyContent="center"
              bg={tone === 'match' ? 'green.50' : 'orange.50'}
              color={tone === 'match' ? 'green.600' : 'orange.500'}
            >
              {tone === 'match' ? <Check size={11} weight="bold" /> : <Box w="6px" h="1.5px" bg="currentColor" borderRadius="full" />}
            </Box>
            <Box>
              {label && (
                <Text fontSize="md" fontWeight="medium" color="gray.900" lineHeight="1.4">
                  {label}
                </Text>
              )}
              <Text fontSize={label ? 'sm' : 'md'} color="gray.600" lineHeight="1.55" mt={label ? 0.5 : 0}>
                <RichText>{text}</RichText>
              </Text>
            </Box>
          </HStack>
        )
      })}
    </VStack>
  )

  const fitMeta = result ? FIT_META[result.fit] : null

  const resultView = result && fitMeta && (
    <VStack spacing={7} align="stretch" py={1}>
      {/* Verdict */}
      <Box bg={fitMeta.bg} borderRadius="2xl" p={{ base: 5, lg: 6 }}>
        <HStack spacing={3} mb={3} color={fitMeta.color}>
          <HStack spacing={1} aria-hidden>
            {[1, 2, 3, 4].map((i) => (
              <Box key={i} w="18px" h="6px" borderRadius="full" bg={i <= fitMeta.steps ? 'currentColor' : 'blackAlpha.200'} />
            ))}
          </HStack>
          <Text fontSize="sm" fontWeight="semibold">
            {fitMeta.label}
          </Text>
        </HStack>
        <Heading as="p" fontSize={{ base: 'xl', lg: '2xl' }} fontWeight="normal" lineHeight="1.3" letterSpacing="-0.01em" color="gray.900">
          {result.headline}
        </Heading>
        <Text fontSize="md" color="gray.700" lineHeight="1.65" mt={3}>
          <RichText>{result.summary}</RichText>
        </Text>
        <Text fontSize="xs" color="gray.500" mt={4}>
          AI summary based on my CV and case studies.
        </Text>
      </Box>

      {result.strengths.length > 0 && (
        <Box>
          <SectionLabel>Where I match</SectionLabel>
          <PointList items={result.strengths} tone="match" />
        </Box>
      )}

      {result.gaps.length > 0 && (
        <Box>
          <SectionLabel>Where I'd grow</SectionLabel>
          <PointList items={result.gaps} tone="grow" />
        </Box>
      )}

      {result.project.title && (
        <Box>
          <SectionLabel>Most relevant case</SectionLabel>
          <Box
            as="button"
            textAlign="left"
            w="full"
            onClick={openCase}
            border="1px solid"
            borderColor="gray.200"
            borderRadius="xl"
            px={4}
            py={3.5}
            transition="border-color 0.2s, background 0.2s"
            _hover={{ borderColor: 'gray.300', bg: 'gray.50' }}
            role="group"
          >
            <HStack justify="space-between" spacing={4}>
              <Box minW={0}>
                <Text fontWeight="medium" color="gray.900" fontSize="md">
                  {result.project.title}
                </Text>
                <Text color="gray.600" fontSize="sm" lineHeight="1.5" mt={0.5}>
                  <RichText>{result.project.reason}</RichText>
                </Text>
              </Box>
              <HStack spacing={1.5} color="gray.500" flexShrink={0} fontSize="sm" transition="color 0.2s" _groupHover={{ color: 'gray.900' }}>
                <Text as="span" display={{ base: 'none', md: 'inline' }}>
                  Open case
                </Text>
                <ArrowRight size={16} />
              </HStack>
            </HStack>
          </Box>
        </Box>
      )}

      {result.nextStep && (
        <Text fontSize="md" color="gray.700" lineHeight="1.6">
          {result.nextStep}
        </Text>
      )}
    </VStack>
  )

  const body = isAnalyzing ? loadingView : result ? resultView : inputView

  const btnSize = isMobile ? 'md' : 'lg'
  const primary = { bg: 'gray.900', color: 'white', _hover: { bg: 'gray.700' }, borderRadius: 'lg' }
  const footer = result ? (
    <VStack spacing={3} w="full">
      <HStack spacing={3} w="full">
        <Button
          size={btnSize}
          variant="ghost"
          color="gray.600"
          onClick={() => {
            setResult(null)
            setJobAd('')
            resetFile()
          }}
        >
          Try another role
        </Button>
        <Button size={btnSize} flex={1} {...primary} rightIcon={<ArrowRight />} onClick={emailAboutRole}>
          Let's talk
        </Button>
      </HStack>
    </VStack>
  ) : (
    <Button
      size={btnSize}
      w="full"
      {...primary}
      leftIcon={<Sparkle weight="fill" />}
      onClick={handleAnalyze}
      isLoading={isAnalyzing}
      loadingText="Analyzing"
      isDisabled={isProcessingFile || charCount === 0}
    >
      Analyze match
    </Button>
  )

  const header = (
    <>
      <HStack spacing={2.5} align="center">
        <Heading fontSize={isMobile ? 'xl' : '2xl'} color="gray.900" fontWeight="normal" letterSpacing="-0.01em">
          {result?.roleTitle ? result.roleTitle : 'Role match'}
        </Heading>
        <Badge fontSize="2xs" px={1.5} borderRadius="full" borderWidth="1px" color="blue.600" borderColor="blue.200" bg="transparent">
          Beta
        </Badge>
      </HStack>
      {!result && !isAnalyzing && (
        <Text fontSize={isMobile ? 'sm' : 'md'} color="gray.500" fontWeight="normal" mt={1.5}>
          Paste a job ad and see where I fit, and where I don't.
        </Text>
      )}
    </>
  )

  return (
    <>
      <input type="file" accept=".jpg,.jpeg,.png,.pdf,.txt" onChange={handleFileUpload} ref={fileInputRef} hidden />

      {isMobile ? (
        <Drawer isOpen={isOpen} onClose={handleClose} placement="bottom">
          <DrawerOverlay bg="blackAlpha.300" backdropFilter="blur(8px)" />
          <DrawerContent borderTopRadius="2xl" maxH="92dvh">
            <DrawerCloseButton size="lg" top={4} />
            <DrawerHeader pt={6} pr={14}>
              {header}
            </DrawerHeader>
            <DrawerBody px={5}>{body}</DrawerBody>
            <DrawerFooter pb="max(16px, env(safe-area-inset-bottom))">
              {footer}
            </DrawerFooter>
          </DrawerContent>
        </Drawer>
      ) : (
        <Modal isOpen={isOpen} onClose={handleClose} size="2xl" scrollBehavior="inside" motionPreset="slideInBottom" isCentered>
          <ModalOverlay bg="blackAlpha.300" backdropFilter="blur(10px)" />
          <ModalContent borderRadius="2xl" mx={4} maxH="90vh">
            <ModalHeader pt={7} pb={5} px={8} pr={16}>
              {header}
            </ModalHeader>
            <ModalCloseButton size="lg" top={5} right={5} />
            <ModalBody px={8}>{body}</ModalBody>
            <ModalFooter px={8} pb={6} pt={4}>
              {footer}
            </ModalFooter>
          </ModalContent>
        </Modal>
      )}
    </>
  )
}
